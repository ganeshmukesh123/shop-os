import type { ITintFormulaLine } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { Ctx } from "../../db/seed";
import { CatalogueRepository } from "../../repositories/CatalogueRepository";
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

/** The shop's brand of this name (case ignored), if it has one. */
export function brandIdByName(handle: Handle, ctx: Ctx, name: string | null): string | null {
  if (!name) return null;
  const lower = name.toLowerCase();
  const brand = new CatalogueRepository(handle, ctx)
    .listBrands()
    .find((candidate) => candidate.name.toLowerCase() === lower);
  return brand?.id ?? null;
}

/**
 * Match each shade on brand + shade code (OD-6): a new code is a new shade at version 1; an
 * existing code gets the next version for a can whose mix changed, and nothing for one that did not.
 */
export function planShades(handle: Handle, ctx: Ctx, ready: readonly IReadyShade[]): IShadePlan[] {
  const tints = new TintRepository(handle, ctx);
  return ready.map((shadeReady) => {
    const brandId = brandIdByName(handle, ctx, shadeReady.shade.brandName);
    const existing = brandId ? tints.findLibraryShade(brandId, shadeReady.shade.shadeCode) : null;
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
