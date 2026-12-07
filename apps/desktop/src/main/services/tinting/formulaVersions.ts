import { CoreError, type ITintFormulaVersion } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { TintRepository } from "../../repositories/TintRepository";

/**
 * tint.formulas.list (spec 002 T095, OD-7): every version of a shade's formula, by can and then
 * newest version first, with colorant names. Read only.
 */
export function listFormulaVersions(
  handle: Handle,
  ctx: ICtx,
  shadeId: string,
): ITintFormulaVersion[] {
  const tints = new TintRepository(handle, ctx);
  if (!tints.getShade(shadeId)) throw new CoreError("NOT_FOUND", "This shade is not here any more");
  const families = new FamilyRepository(handle, ctx);
  const nameOf = (variantId: string) => families.getVariant(variantId)?.displayName ?? "";
  return tints
    .formulasWithTimesForShade(shadeId)
    .map((formula) => ({
      id: formula.id,
      baseVariantId: formula.baseVariantId,
      baseName: nameOf(formula.baseVariantId),
      version: formula.version,
      lines: formula.lines.map((line) => ({ ...line, name: nameOf(line.colorantVariantId) })),
      createdAt: formula.createdAt,
    }))
    .sort(
      (first, second) =>
        first.baseName.localeCompare(second.baseName) || second.version - first.version,
    );
}
