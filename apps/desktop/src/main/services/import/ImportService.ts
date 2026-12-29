import fs from "node:fs";
import {
  CoreError,
  findImportDuplicates,
  importCommitInput,
  importPreviewInput,
  importPreviewRowsInput,
  readItemImportRows,
  type IImportError,
  type IImportFamily,
  type IImportPreviewRow,
  type IItemImportPreview,
  type IShadeImportPreview,
  type ImportCommitInput,
  type ImportPreviewInput,
  type ImportPreviewRowsInput,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { ImportRepository } from "../../repositories/ImportRepository";
import { CatalogueService } from "../catalogue";
import type { SearchService } from "../search";
import { commitFamilies } from "./commitFamilies";
import { SOURCE_CHANGED_MESSAGE } from "./constants";
import { compareWithShop } from "./itemPreview";
import {
  buildItemPreviewRows,
  buildShadePreviewRows,
  selectItemFamilies,
  selectReadyShades,
  summarizePreviewRows,
} from "./previewRows";
import { PreviewStore } from "./PreviewStore";
import { fingerprintBytes, readImportFileWithFingerprint } from "./readImportFile";
import { checkShadeFile, saveShades, type IReadyShade } from "./shadeImport";
import { countPlans, planShades } from "./shadePlan";

interface IKeptItemPreview {
  families: IImportFamily[];
  errors: IImportError[];
  rows: IImportPreviewRow[];
  sourceFilePath: string;
  sourceFingerprint: string;
}

interface IKeptShadePreview {
  ready: IReadyShade[];
  errors: IImportError[];
  rows: IImportPreviewRow[];
  sourceFilePath: string;
  sourceFingerprint: string;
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
  private readonly shadePreviews: PreviewStore<IKeptShadePreview>;

  private readonly readFile: (filePath: string) => Uint8Array;
  private readonly search?: Pick<SearchService, "refreshAll">;

  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    options: IImportServiceOptions = {},
  ) {
    this.readFile = options.readFile ?? ((filePath) => fs.readFileSync(filePath));
    this.search = options.search;
    this.itemPreviews = new PreviewStore(options.nowMs ?? Date.now);
    this.shadePreviews = new PreviewStore(options.nowMs ?? Date.now);
  }

  previewItems(raw: ImportPreviewInput): IItemImportPreview {
    const input = importPreviewInput.parse(raw);
    const { rows, sourceFingerprint } = readImportFileWithFingerprint(
      input.filePath,
      this.readFile,
    );
    const knownUnits = new CatalogueService(this.db, this.ctx)
      .listUnits()
      .units.map((unit) => unit.code);
    const read = readItemImportRows(rows, { knownUnits });
    const existing = new ImportRepository(this.db, this.ctx).existing();
    const shop = compareWithShop(read.families, existing);
    const errors = [...read.errors, ...shop.clashErrors].sort(
      (first, second) => first.row - second.row,
    );
    const duplicateGroups = findImportDuplicates(shop.newFamilies, existing.candidates);
    const previewRows = buildItemPreviewRows(shop.families, shop.alreadyInShop, duplicateGroups);
    return {
      previewId: this.itemPreviews.put({
        families: shop.families,
        errors,
        rows: previewRows,
        sourceFilePath: input.filePath,
        sourceFingerprint,
      }),
      rowsOk: shop.families.reduce((total, family) => total + family.variants.length, 0),
      errors,
      duplicateGroups,
      missingUnits: read.missingUnits,
      alreadyInShop: shop.alreadyInShop,
      ...summarizePreviewRows(previewRows),
    };
  }

  /** import.preview.rows (spec 020 M5): page through previewed non-error rows. */
  getPreviewRows(raw: ImportPreviewRowsInput): { rows: IImportPreviewRow[]; total: number } {
    const input = importPreviewRowsInput.parse(raw);
    const storedRows = this.findPreviewRows(input.previewId);
    return {
      rows: storedRows.slice(input.offset, input.offset + input.limit),
      total: storedRows.length,
    };
  }

  private findPreviewRows(previewId: string): IImportPreviewRow[] {
    try {
      return this.itemPreviews.get(previewId).rows;
    } catch {
      return this.shadePreviews.get(previewId).rows;
    }
  }

  private assertSourceUnchanged(
    sourceFilePath: string,
    expectedFingerprint: string,
    forgetPreview: () => void,
  ): void {
    let currentBytes: Uint8Array;
    try {
      currentBytes = this.readFile(sourceFilePath);
    } catch {
      forgetPreview();
      throw new CoreError("PREVIEW_EXPIRED", SOURCE_CHANGED_MESSAGE);
    }
    const isSourceChanged = fingerprintBytes(currentBytes) !== expectedFingerprint;
    if (isSourceChanged) {
      forgetPreview();
      throw new CoreError("PREVIEW_EXPIRED", SOURCE_CHANGED_MESSAGE);
    }
  }

  /** Save the previewed rows in ONE transaction; error rows only when the owner leaves them out. */
  commitItems(raw: ImportCommitInput): { familiesCreated: number; variantsCreated: number } {
    const input = importCommitInput.parse(raw);
    const preview = this.itemPreviews.get(input.previewId);
    this.assertSourceUnchanged(preview.sourceFilePath, preview.sourceFingerprint, () =>
      this.itemPreviews.forget(input.previewId),
    );
    if (preview.errors.length > 0 && !input.excludeErrorRows) {
      throw new CoreError("PREVIEW_HAS_ERRORS", "Fix the rows with errors, or leave them out");
    }
    const familiesToCommit =
      input.excludeKeys !== undefined
        ? selectItemFamilies(preview.families, preview.rows, input.excludeKeys)
        : preview.families;
    const totals = this.db.transaction((transaction) =>
      commitFamilies(transaction, this.ctx, familiesToCommit),
    );
    this.itemPreviews.forget(input.previewId);
    // The new families join the bill search now, not at the next start
    if (totals.variantsCreated > 0) this.search?.refreshAll();
    return totals;
  }

  /** import.shades.preview: what a shade file would add, with nothing saved (FR-013). */
  previewShades(raw: ImportPreviewInput): IShadeImportPreview {
    const input = importPreviewInput.parse(raw);
    const { rows, sourceFingerprint } = readImportFileWithFingerprint(
      input.filePath,
      this.readFile,
    );
    const checked = checkShadeFile(this.db, this.ctx, rows);
    const plans = planShades(this.db, this.ctx, checked.ready);
    const previewRows = buildShadePreviewRows(plans);
    return {
      previewId: this.shadePreviews.put({
        ...checked,
        rows: previewRows,
        sourceFilePath: input.filePath,
        sourceFingerprint,
      }),
      shadesOk: checked.ready.length,
      ...countPlans(plans),
      formulasOk: checked.ready.reduce((total, ready) => total + ready.formulas.length, 0),
      errors: checked.errors,
      ...summarizePreviewRows(previewRows),
    };
  }

  /** import.shades.commit: the good shades in ONE transaction, as for items. */
  commitShades(raw: ImportCommitInput): { shadesCreated: number; formulasCreated: number } {
    const input = importCommitInput.parse(raw);
    const preview = this.shadePreviews.get(input.previewId);
    this.assertSourceUnchanged(preview.sourceFilePath, preview.sourceFingerprint, () =>
      this.shadePreviews.forget(input.previewId),
    );
    if (preview.errors.length > 0 && !input.excludeErrorRows) {
      throw new CoreError("PREVIEW_HAS_ERRORS", "Fix the rows with errors, or leave them out");
    }
    const shadesToCommit =
      input.excludeKeys !== undefined
        ? selectReadyShades(preview.ready, preview.rows, input.excludeKeys)
        : preview.ready;
    const totals = this.db.transaction((transaction) =>
      saveShades(transaction, this.ctx, shadesToCommit),
    );
    this.shadePreviews.forget(input.previewId);
    return totals;
  }
}
