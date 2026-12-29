import { and, eq, inArray, isNull } from "drizzle-orm";
import { importFamilyKey, type FamilyKind, type IDuplicateCandidate } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { brand } from "../../db/catalogueSchema";
import { itemFamily, itemVariant } from "../../db/itemSchema";
import type { ICtx } from "../../db/seed";

/** A base paint can the shop sells, with its family and the family's brand (if any). */
export interface IBaseCan {
  familyId: string;
  familyName: string;
  brandId: string | null;
  brandName: string | null;
  axes: Record<string, string>;
  variantId: string;
}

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
    private readonly ctx: ICtx,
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
      .where(
        and(
          eq(itemVariant.shopId, this.ctx.shopId),
          isNull(itemVariant.mergedIntoId),
          isNull(itemVariant.systemKey),
        ),
      )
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
    baseCans: IBaseCan[];
  } {
    const rows = this.databaseHandle
      .select({
        variantId: itemVariant.id,
        displayName: itemVariant.displayName,
        axes: itemVariant.axes,
        familyId: itemFamily.id,
        familyName: itemFamily.name,
        kind: itemFamily.kind,
        brandId: itemFamily.brandId,
        brandName: brand.name,
      })
      .from(itemVariant)
      .innerJoin(itemFamily, eq(itemFamily.id, itemVariant.familyId))
      .leftJoin(brand, eq(brand.id, itemFamily.brandId))
      .where(and(...this.liveVariantFilter(), inArray(itemFamily.kind, ["colorant", "base_paint"])))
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
        .map(({ familyId, familyName, brandId, brandName, axes, variantId }) => ({
          familyId,
          familyName,
          brandId,
          brandName,
          axes: JSON.parse(axes) as Record<string, string>,
          variantId,
        })),
    };
  }

  /** The shop's variants a bill can use: active and not merged into another. */
  private liveVariantFilter() {
    return [
      eq(itemVariant.shopId, this.ctx.shopId),
      isNull(itemVariant.mergedIntoId),
      isNull(itemVariant.systemKey),
      eq(itemVariant.isActive, 1),
    ];
  }

  /** Of these variants, the ones still active and not merged (a commit re-checks its preview). */
  liveVariantIds(variantIds: readonly string[]): Set<string> {
    const rows = this.databaseHandle
      .select({ variantId: itemVariant.id })
      .from(itemVariant)
      .where(and(...this.liveVariantFilter(), inArray(itemVariant.id, [...variantIds])))
      .all();
    return new Set(rows.map((row) => row.variantId));
  }
}
