import { and, eq, inArray, isNull } from "drizzle-orm";
import { importFamilyKey, type FamilyKind, type IDuplicateCandidate } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { brand } from "../../db/catalogueSchema";
import { itemFamily, itemVariant } from "../../db/itemSchema";
import type { Ctx } from "../../db/seed";

/** A family the shop has, as an import compares a file's family with it. */
export interface IShopFamily {
  familyId: string;
  kind: FamilyKind;
  brandName: string | null;
}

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
        familyKind: itemFamily.kind,
        brandId: itemFamily.brandId,
        brandName: brand.name,
        categoryId: itemFamily.categoryId,
      })
      .from(itemVariant)
      .innerJoin(itemFamily, eq(itemFamily.id, itemVariant.familyId))
      .leftJoin(brand, eq(brand.id, itemFamily.brandId))
      .where(and(eq(itemVariant.shopId, this.ctx.shopId), isNull(itemVariant.mergedIntoId)))
      .all();
  }

  /**
   * "family key|signature" of each variant the shop has (a family key is its name and brand), and
   * its families by name in lower case: a family name is the shop's only one (DUPLICATE_NAME).
   */
  existing(): {
    keys: Set<string>;
    familyByName: Map<string, IShopFamily>;
    candidates: IDuplicateCandidate[];
  } {
    const variants = this.liveVariants();
    return {
      keys: new Set(
        variants.map(
          (variant) =>
            `${importFamilyKey(variant.familyName, variant.brandName)}|${variant.axisSignature}`,
        ),
      ),
      familyByName: new Map(
        variants.map((variant) => [
          variant.familyName.toLowerCase(),
          {
            familyId: variant.familyId,
            kind: variant.familyKind as FamilyKind,
            brandName: variant.brandName,
          },
        ]),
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

  /**
   * The shop's colorants by name, the names more than one colorant has, and its base cans, for a
   * shade file (spec 002 T076).
   */
  tintCatalogue(): {
    colorantIdByName: Map<string, string>;
    ambiguousColorants: Set<string>;
    baseCans: { familyName: string; axes: Record<string, string>; variantId: string }[];
  } {
    const rows = this.databaseHandle
      .select({
        variantId: itemVariant.id,
        displayName: itemVariant.displayName,
        axes: itemVariant.axes,
        familyName: itemFamily.name,
        kind: itemFamily.kind,
      })
      .from(itemVariant)
      .innerJoin(itemFamily, eq(itemFamily.id, itemVariant.familyId))
      .where(
        and(
          eq(itemVariant.shopId, this.ctx.shopId),
          isNull(itemVariant.mergedIntoId),
          inArray(itemFamily.kind, ["colorant", "base_paint"]),
        ),
      )
      .all();
    const colorants = rows.filter((row) => row.kind === "colorant");
    const colorantNames = colorants.map((row) => row.displayName);
    return {
      colorantIdByName: new Map(colorants.map((row) => [row.displayName, row.variantId])),
      ambiguousColorants: new Set(
        colorantNames.filter((name, nameIndex) => colorantNames.indexOf(name) !== nameIndex),
      ),
      baseCans: rows
        .filter((row) => row.kind === "base_paint")
        .map((row) => ({
          familyName: row.familyName,
          axes: JSON.parse(row.axes) as Record<string, string>,
          variantId: row.variantId,
        })),
    };
  }
}
