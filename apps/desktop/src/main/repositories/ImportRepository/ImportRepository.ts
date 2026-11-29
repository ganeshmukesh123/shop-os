import { and, eq, isNull } from "drizzle-orm";
import type { IDuplicateCandidate } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { itemFamily, itemVariant } from "../../db/itemSchema";
import type { Ctx } from "../../db/seed";

/** What an import needs to know about the items the shop already has (spec 002 T076). */
export class ImportRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: Ctx,
  ) {}

  /** Every active, unmerged variant with its family: names, ids and attribute signatures. */
  private liveVariants() {
    return this.databaseHandle
      .select({
        variantId: itemVariant.id,
        displayName: itemVariant.displayName,
        axisSignature: itemVariant.axisSignature,
        familyId: itemFamily.id,
        familyName: itemFamily.name,
        brandId: itemFamily.brandId,
        categoryId: itemFamily.categoryId,
      })
      .from(itemVariant)
      .innerJoin(itemFamily, eq(itemFamily.id, itemVariant.familyId))
      .where(and(eq(itemVariant.shopId, this.ctx.shopId), isNull(itemVariant.mergedIntoId)))
      .all();
  }

  /** "family name in lower case|signature" of each variant the shop has, and its families by name. */
  existing(): {
    keys: Set<string>;
    familyIdByName: Map<string, string>;
    candidates: IDuplicateCandidate[];
  } {
    const variants = this.liveVariants();
    return {
      keys: new Set(
        variants.map((variant) => `${variant.familyName.toLowerCase()}|${variant.axisSignature}`),
      ),
      familyIdByName: new Map(
        variants.map((variant) => [variant.familyName.toLowerCase(), variant.familyId]),
      ),
      candidates: variants.map(
        ({ variantId, displayName, brandId, categoryId, axisSignature }) => ({
          variantId,
          displayName,
          brandId,
          categoryId,
          axisSignature,
        }),
      ),
    };
  }
}
