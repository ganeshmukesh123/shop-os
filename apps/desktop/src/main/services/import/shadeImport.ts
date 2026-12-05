import {
  CoreError,
  mergeShadesByBrand,
  readShadeImportRows,
  type IImportError,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { Ctx } from "../../db/seed";
import { ImportRepository, libraryShadeKey } from "../../repositories/ImportRepository";
import { TintRepository } from "../../repositories/TintRepository";
import { PREVIEW_CHANGED_MESSAGE } from "./constants";
import { matchShade, type IReadyShade } from "./shadeMatch";

export type { IReadyShade } from "./shadeMatch";

/** The shades the library does not have yet, and a problem on the first row of each it has. */
function splitByLibrary(
  shades: readonly IReadyShade[],
  imports: ImportRepository,
  brandNameById: ReadonlyMap<string, string>,
) {
  const inLibrary = imports.libraryShadeKeys();
  const isInLibrary = (ready: IReadyShade) =>
    inLibrary.has(libraryShadeKey(ready.brandId, ready.shade.shadeCode));
  return {
    newShades: shades.filter((ready) => !isInLibrary(ready)),
    errors: shades.filter(isInLibrary).map(({ brandId, shade }): IImportError => ({
      row: shade.rowNumbers[0]!,
      column: "Shade code",
      message: `${brandNameById.get(brandId)} ${shade.shadeCode} is already in the shade library`,
    })),
  };
}

/**
 * Check a shade file against the shop (spec 002 T076, FR-013): each shade's product, cans and
 * colorants (shadeMatch); one brand's code across products as one shade (owner decision 3A); and
 * a shade the library already has for that brand and code (unique per brand, data-model).
 */
export function checkShadeFile(handle: Handle, ctx: Ctx, rows: readonly (readonly string[])[]) {
  const imports = new ImportRepository(handle, ctx);
  const catalogue = imports.tintCatalogue();
  const read = readShadeImportRows(rows, {
    knownColorants: [...catalogue.colorantIdByName.keys()],
  });
  const matched = read.shades.map((shade) => matchShade(shade, catalogue));
  const merged = mergeShadesByBrand(matched.flatMap((match) => (match.ready ? [match.ready] : [])));
  const brandNameById = new Map(
    catalogue.baseCans.map((can) => [can.brandId ?? "", can.brandName ?? ""]),
  );
  const library = splitByLibrary(merged.shades, imports, brandNameById);
  const errors = [
    ...read.errors,
    ...matched.flatMap((match) => match.errors),
    ...merged.errors,
    ...library.errors,
  ];
  return {
    ready: library.newShades,
    errors: errors.sort((first, second) => first.row - second.row),
  };
}

/** PREVIEW_EXPIRED when a can or colorant the preview found was merged or made inactive since. */
function assertStillLive(imports: ImportRepository, ready: readonly IReadyShade[]): void {
  const usedIds = new Set(
    ready.flatMap(({ formulas }) =>
      formulas.flatMap((formula) => [
        formula.baseVariantId,
        ...formula.lines.map((line) => line.colorantVariantId),
      ]),
    ),
  );
  const hasGoneVariant = imports.liveVariantIds([...usedIds]).size < usedIds.size;
  if (hasGoneVariant) {
    throw new CoreError("PREVIEW_EXPIRED", PREVIEW_CHANGED_MESSAGE);
  }
}

/**
 * Inside the caller's transaction: each shade as a library shade of its base paint's brand, with
 * its first formulas, after checking the preview's cans and colorants are still sold. Rejected,
 * never moved to a merge's survivor.
 */
export function saveShades(handle: Handle, ctx: Ctx, ready: readonly IReadyShade[]) {
  assertStillLive(new ImportRepository(handle, ctx), ready);
  const tints = new TintRepository(handle, ctx);
  let formulasCreated = 0;
  ready.forEach(({ brandId, shade, formulas }) => {
    const saved = tints.insertShade({
      shadeCode: shade.shadeCode,
      shadeName: shade.shadeName,
      brandId,
      shadeCard: null,
      source: "library",
      customerLabel: null,
      siteLabel: null,
    });
    formulas.forEach((formula) => {
      tints.insertFormula({
        shadeId: saved.id,
        baseVariantId: formula.baseVariantId,
        version: 1,
        lines: formula.lines,
      });
      formulasCreated += 1;
    });
  });
  return { shadesCreated: ready.length, formulasCreated };
}
