import fs from "node:fs";
import {
  CoreError,
  buildAxisSignature,
  findImportDuplicates,
  importCommitInput,
  importPreviewInput,
  readItemImportRows,
  type IImportError,
  type IImportFamily,
  type IItemImportPreview,
  type IShadeImportPreview,
  type ImportCommitInput,
  type ImportPreviewInput,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { Ctx } from "../../db/seed";
import { ImportRepository } from "../../repositories/ImportRepository";
import { CatalogueService } from "../catalogue";
import type { SearchService } from "../search";
import { commitFamilies } from "./commitFamilies";
import { PreviewStore } from "./PreviewStore";
import { readImportFile } from "./readImportFile";
import { checkShadeFile, saveShades, type IReadyShade } from "./shadeImport";
import { countPlans, planShades } from "./shadePlan";

interface IKeptItemPreview {
  families: IImportFamily[];
  errors: IImportError[];
}

/** What an ImportService reads with, its clock, and the search it refreshes; tests replace them. */
export interface IImportServiceOptions {
  readFile?: (filePath: string) => Uint8Array;
  nowMs?: () => number;
  search?: Pick<SearchService, "refreshAll">;
}

/**
 * import.items.preview and .commit (spec 002 T076, FR-011): read the file, check every row and
 * show what would happen with nothing saved; then save the good rows in one transaction.
 */
export class ImportService {
  private readonly itemPreviews: PreviewStore<IKeptItemPreview>;
  private readonly shadePreviews: PreviewStore<{ ready: IReadyShade[]; errors: IImportError[] }>;

  private readonly readFile: (filePath: string) => Uint8Array;
  private readonly search?: Pick<SearchService, "refreshAll">;

  constructor(
    private readonly db: DB,
    private readonly ctx: Ctx,
    options: IImportServiceOptions = {},
  ) {
    this.readFile = options.readFile ?? ((filePath) => fs.readFileSync(filePath));
    this.search = options.search;
    this.itemPreviews = new PreviewStore(options.nowMs ?? Date.now);
    this.shadePreviews = new PreviewStore(options.nowMs ?? Date.now);
  }

  previewItems(raw: ImportPreviewInput): IItemImportPreview {
    const input = importPreviewInput.parse(raw);
    const rows = readImportFile(input.filePath, this.readFile);
    const knownUnits = new CatalogueService(this.db, this.ctx)
      .listUnits()
      .units.map((unit) => unit.code);
    const read = readItemImportRows(rows, { knownUnits });
    const existing = new ImportRepository(this.db, this.ctx).existing();
    const isInShop = (familyName: string, axes: Record<string, string>) =>
      existing.keys.has(`${familyName.toLowerCase()}|${buildAxisSignature(axes)}`);
    const alreadyInShop = read.families.flatMap((family) =>
      family.variants
        .filter((variant) => isInShop(family.name, variant.axes))
        .map((variant) => variant.rowNumber),
    );
    const newFamilies = read.families.map((family) => ({
      ...family,
      variants: family.variants.filter((variant) => !isInShop(family.name, variant.axes)),
    }));
    return {
      previewId: this.itemPreviews.put({ families: read.families, errors: read.errors }),
      rowsOk: read.families.reduce((total, family) => total + family.variants.length, 0),
      errors: read.errors,
      duplicateGroups: findImportDuplicates(newFamilies, existing.candidates),
      missingUnits: read.missingUnits,
      alreadyInShop,
    };
  }

  /** Save the previewed rows in ONE transaction; error rows only when the owner leaves them out. */
  commitItems(raw: ImportCommitInput): { familiesCreated: number; variantsCreated: number } {
    const input = importCommitInput.parse(raw);
    const preview = this.itemPreviews.get(input.previewId);
    if (preview.errors.length > 0 && !input.excludeErrorRows) {
      throw new CoreError("PREVIEW_HAS_ERRORS", "Fix the rows with errors, or leave them out");
    }
    const totals = this.db.transaction((transaction) =>
      commitFamilies(transaction, this.ctx, preview.families),
    );
    this.itemPreviews.forget(input.previewId);
    // The new families join the bill search now, not at the next start
    if (totals.variantsCreated > 0) this.search?.refreshAll();
    return totals;
  }

  /** import.shades.preview: what a shade file would add, with nothing saved (FR-013). */
  previewShades(raw: ImportPreviewInput): IShadeImportPreview {
    const input = importPreviewInput.parse(raw);
    const checked = checkShadeFile(
      this.db,
      this.ctx,
      readImportFile(input.filePath, this.readFile),
    );
    return {
      previewId: this.shadePreviews.put(checked),
      shadesOk: checked.ready.length,
      ...countPlans(planShades(this.db, this.ctx, checked.ready)),
      formulasOk: checked.ready.reduce((total, ready) => total + ready.formulas.length, 0),
      errors: checked.errors,
    };
  }

  /** import.shades.commit: the good shades in ONE transaction, as for items. */
  commitShades(raw: ImportCommitInput): { shadesCreated: number; formulasCreated: number } {
    const input = importCommitInput.parse(raw);
    const preview = this.shadePreviews.get(input.previewId);
    if (preview.errors.length > 0 && !input.excludeErrorRows) {
      throw new CoreError("PREVIEW_HAS_ERRORS", "Fix the rows with errors, or leave them out");
    }
    const totals = this.db.transaction((transaction) =>
      saveShades(transaction, this.ctx, preview.ready),
    );
    this.shadePreviews.forget(input.previewId);
    return totals;
  }
}
