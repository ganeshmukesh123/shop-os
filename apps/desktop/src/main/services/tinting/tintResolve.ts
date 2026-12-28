import {
  CoreError,
  resolveTintFormula,
  type ITintResolved,
  type TintResolveInput,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { TintRepository } from "../../repositories/TintRepository";
import { finalSurvivorOf } from "../barcode";
import { prepareTintedLine } from "../BillingService/tintedLines";

/**
 * tint.resolve (spec 002 T060, FR-014): the base can for the chosen pack, the shade's current
 * formula, the colorant amounts with their stock, and the price and cost of one can.
 */
/** The shade's current formula for the chosen pack of the product (NOT_FOUND, NO_FORMULA...). */
function formulaFor(families: FamilyRepository, tints: TintRepository, input: TintResolveInput) {
  const family = families.getFamily(input.productFamilyId);
  const variants = family ? families.listVariants(family.id) : [];
  const pack = variants.find((variant) => variant.id === input.packVariantId);
  if (!family || !pack) throw new CoreError("NOT_FOUND", "This paint is not here any more");
  const bases = variants.map((variant) => ({
    variantId: variant.id,
    kind: family.kind,
    axes: variant.axes,
  }));
  return resolveTintFormula(
    {
      shadeId: input.shadeId,
      baseType: pack.axes.base_type ?? "",
      packSize: pack.axes.pack_size ?? "",
    },
    bases,
    formulasOnCans(
      families,
      tints,
      input.shadeId,
      variants.map(({ id }) => id),
    ),
  ).formula;
}

/**
 * The shade's formulas on these cans. A can merged into one of them brings its formula along, used
 * when the survivor has none of its own for the shade (PRD FR-ITM-009: history moves to the
 * survivor). The formula keeps its id; only the can it is listed on changes.
 */
function formulasOnCans(
  families: FamilyRepository,
  tints: TintRepository,
  shadeId: string,
  canIds: readonly string[],
) {
  const own = tints.formulasFor(shadeId, canIds);
  const mergedIn = tints
    .formulasForShade(shadeId)
    .map((formula) => ({
      ...formula,
      baseVariantId: finalSurvivorOf(families, formula.baseVariantId),
    }))
    .filter(
      (formula) =>
        canIds.includes(formula.baseVariantId) &&
        !own.some((ownFormula) => ownFormula.baseVariantId === formula.baseVariantId),
    );
  return [...own, ...mergedIn];
}

/**
 * tint.resolve (spec 002 T060, FR-014): the base can for the chosen pack, the shade's current
 * formula, the colorant amounts with their stock, and the price and cost of one can.
 */
export function resolveTint(handle: Handle, ctx: ICtx, input: TintResolveInput): ITintResolved {
  const families = new FamilyRepository(handle, ctx);
  const tints = new TintRepository(handle, ctx);
  const { id: formulaId } = formulaFor(families, tints, input);
  const formula = tints.getFormula(formulaId)!;
  const canId = finalSurvivorOf(families, formula.baseVariantId);
  const tinted = prepareTintedLine(handle, ctx, { itemId: canId, tint: { formulaId } })!;
  const stockOf = (colorantId: string) =>
    families.getVariant(finalSurvivorOf(families, colorantId))?.stockMilli ?? 0;
  return {
    baseVariant: families.getVariant(canId)!,
    formula,
    lines: tinted.colorants.map((colorant) => ({
      colorantVariantId: colorant.colorantVariantId,
      name: colorant.colorantNameSnapshot,
      qtyMilli: colorant.qtyMilli,
      stockMilli: stockOf(colorant.colorantVariantId),
    })),
    unitPricePaise: tinted.unitPricePaise,
    chargePaise: tinted.tintChargePaise,
    costPaise: tinted.costPaise,
  };
}
