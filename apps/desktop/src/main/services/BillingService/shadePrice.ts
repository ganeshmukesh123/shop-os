import type { FamilyRepository } from "../../repositories/FamilyRepository";
import type { TintRepository } from "../../repositories/TintRepository";
import { finalSurvivorOf } from "../barcode";

/**
 * The shade's own price on this base can, or null (FR-015). A price saved against a can that was
 * later merged follows it to the survivor. The can's own price wins; among merged cans, the most
 * recently saved one.
 */
export function shadePriceOn(
  repositories: { families: FamilyRepository; tints: TintRepository },
  shadeId: string,
  baseVariantId: string,
): number | null {
  const prices = repositories.tints.shadePrices(shadeId);
  const ownPrice = prices.find((price) => price.baseVariantId === baseVariantId);
  const applicablePrice =
    ownPrice ??
    prices.find(
      (price) =>
        price.mergedIntoId !== null &&
        finalSurvivorOf(repositories.families, price.mergedIntoId) === baseVariantId,
    );
  return applicablePrice?.pricePaise ?? null;
}
