import {
  CoreError,
  mergeShadesByBrand,
  normaliseShadeCode,
  readShadeImportRows,
  type IImportError,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { ImportRepository } from "../../repositories/ImportRepository";
import { TintRepository } from "../../repositories/TintRepository";
import { PREVIEW_CHANGED_MESSAGE } from "./constants";
import { matchShade, type IReadyShade } from "./shadeMatch";
import { planShades } from "./shadePlan";

export type { IReadyShade } from "./shadeMatch";

/**
 * Check a shade file against the shop (spec 002 T076, FR-013): each shade's product, cans and
 * colorants (shadeMatch), and one brand's code across products as one shade (owner decision 3A).
 * A shade the library already has is not an error: saving it adds only changed mixes (OD-6).
 */
export function checkShadeFile(handle: Handle, ctx: ICtx, rows: readonly (readonly string[])[]) {
  const catalogue = new ImportRepository(handle, ctx).tintCatalogue();
  const read = readShadeImportRows(rows, {
    knownColorants: [...catalogue.colorantIdByName.keys()],
  });
  const matched = read.shades.map((shade) => matchShade(shade, catalogue));
  const merged = mergeShadesByBrand(matched.flatMap((match) => (match.ready ? [match.ready] : [])));
  const errors: IImportError[] = [
    ...read.errors,
    ...matched.flatMap((match) => match.errors),
    ...merged.errors,
  ];
  return {
    ready: merged.shades,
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
 * Inside the caller's transaction: check the preview's cans and colorants are still sold, plan
 * again against the shop as it is now (OD-6), then save new shades under their base paint's brand
 * (owner decision C: never a new brand) and the new formula versions only.
 */
export function saveShades(handle: Handle, ctx: ICtx, ready: readonly IReadyShade[]) {
  assertStillLive(new ImportRepository(handle, ctx), ready);
  const tints = new TintRepository(handle, ctx);
  const totals = { shadesCreated: 0, formulasCreated: 0 };
  planShades(handle, ctx, ready).forEach((plan) => {
    const { brandId, shade, formulas } = plan.ready;
    const shadeId =
      plan.existingShadeId ??
      tints.insertShade({
        shadeCode: normaliseShadeCode(shade.shadeCode),
        shadeName: shade.shadeName,
        brandId,
        shadeCard: null,
        source: "library",
        customerLabel: null,
        siteLabel: null,
      }).id;
    totals.shadesCreated += plan.existingShadeId ? 0 : 1;
    formulas.forEach((formula, formulaIndex) => {
      const version = plan.versions[formulaIndex];
      if (version === null || version === undefined) return;
      tints.insertFormula({
        shadeId,
        baseVariantId: formula.baseVariantId,
        version,
        lines: formula.lines,
      });
      totals.formulasCreated += 1;
    });
  });
  return totals;
}
