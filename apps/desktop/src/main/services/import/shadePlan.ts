import { canonicalShadeCode, type ITintFormulaLine, type ITintShade } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { TintRepository } from "../../repositories/TintRepository";
import type { IReadyShade } from "./shadeImport";

/** What saving one shade of the file would do (spec 002 T091, OD-6). */
export interface IShadePlan {
  ready: IReadyShade;
  /** The library shade with the same brand and code, or null for a new shade */
  existingShadeId: string | null;
  /** The version to save for each can, or null when its mix is unchanged */
  versions: (number | null)[];
}

/** The same colorants in the same amounts, in any order. */
function isSameMix(first: readonly ITintFormulaLine[], second: readonly ITintFormulaLine[]) {
  const key = (lines: readonly ITintFormulaLine[]) =>
    lines
      .map((line) => `${line.colorantVariantId}=${line.qtyMilli}`)
      .sort()
      .join("|");
  return key(first) === key(second);
}

/**
 * Match each shade on brand + shade code (OD-6): a new code is a new shade at version 1; an
 * existing code gets the next version for a can whose mix changed, and nothing for one that did not.
 */
export function planShades(handle: Handle, ctx: ICtx, ready: readonly IReadyShade[]): IShadePlan[] {
  const tints = new TintRepository(handle, ctx);
  const indexByBrand = new Map<string, ReadonlyMap<string, ITintShade>>();
  const findCachedLibraryShade = (brandId: string, shadeCode: string): ITintShade | null => {
    let brandIndex = indexByBrand.get(brandId);
    if (!brandIndex) {
      brandIndex = tints.libraryShadeIndexForBrand(brandId);
      indexByBrand.set(brandId, brandIndex);
    }
    return brandIndex.get(canonicalShadeCode(shadeCode)) ?? null;
  };
  return ready.map((shadeReady) => {
    const existing = findCachedLibraryShade(shadeReady.brandId, shadeReady.shade.shadeCode);
    if (!existing)
      return {
        ready: shadeReady,
        existingShadeId: null,
        versions: shadeReady.formulas.map(() => 1),
      };
    const versions = shadeReady.formulas.map((formula) => {
      const versionsOfCan = tints.formulasFor(existing.id, [formula.baseVariantId]);
      const current = versionsOfCan.reduce<(typeof versionsOfCan)[number] | null>(
        (highest, candidate) =>
          !highest || candidate.version > highest.version ? candidate : highest,
        null,
      );
      if (current && isSameMix(current.lines, formula.lines)) return null;
      return (current?.version ?? 0) + 1;
    });
    return { ready: shadeReady, existingShadeId: existing.id, versions };
  });
}

/** The preview's counts: "48 unchanged, 2 new formula versions, 0 new shades". */
export function countPlans(plans: readonly IShadePlan[]) {
  const existing = plans
    .filter((plan) => plan.existingShadeId !== null)
    .flatMap((plan) => plan.versions);
  return {
    newShades: plans.filter((plan) => plan.existingShadeId === null).length,
    newVersions: existing.filter((version) => version !== null).length,
    unchanged: existing.filter((version) => version === null).length,
  };
}
