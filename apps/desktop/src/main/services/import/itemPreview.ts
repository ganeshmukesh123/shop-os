import {
  ITEM_COLUMNS,
  buildAxisSignature,
  importFamilyKey,
  type IImportError,
  type IImportFamily,
} from "@shopos/core";
import type { ImportRepository, IShopFamily } from "../../repositories/ImportRepository";

type ExistingItems = ReturnType<ImportRepository["existing"]>;

const lowerBrandOf = (brandName: string | null) => (brandName ?? "").toLowerCase();

/** Why the file's family cannot join the shop's family of that name, or undefined when it can. */
export function familyClashOf(
  family: IImportFamily,
  shopFamily: IShopFamily | undefined,
): Omit<IImportError, "row"> | undefined {
  const isNewFamily = shopFamily === undefined;
  if (isNewFamily) {
    return undefined;
  }
  const isOtherBrand = lowerBrandOf(family.brandName) !== lowerBrandOf(shopFamily.brandName);
  if (isOtherBrand) {
    const brandLabel = shopFamily.brandName ? `brand ${shopFamily.brandName}` : "no brand";
    const message = `The shop's ${family.name} has ${brandLabel}. Give this family another name`;
    return { column: ITEM_COLUMNS.brand, message };
  }
  const isOtherKind = shopFamily.kind !== family.kind;
  return isOtherKind
    ? {
        column: ITEM_COLUMNS.kind,
        message: `Kind must be ${shopFamily.kind}, like ${family.name} in the shop`,
      }
    : undefined;
}

const clashOf = (family: IImportFamily, existing: ExistingItems) =>
  familyClashOf(family, existing.familyByName.get(family.name.toLowerCase()));

/**
 * The file's families against the shop's (spec 002 FR-011, FR-ITM-008, D10): a family that
 * would join a shop family of another brand or kind is reported on each row and left out; the
 * rows the shop already has are listed, and the rest are new.
 */
export function compareWithShop(families: readonly IImportFamily[], existing: ExistingItems) {
  const kept = families.filter((family) => clashOf(family, existing) === undefined);
  const isInShop = (family: IImportFamily, axes: Record<string, string>) =>
    existing.keys.has(
      `${importFamilyKey(family.name, family.brandName)}|${buildAxisSignature(axes)}`,
    );
  return {
    families: kept,
    clashErrors: families.flatMap((family): IImportError[] => {
      const clash = clashOf(family, existing);
      return clash ? family.variants.map((variant) => ({ row: variant.rowNumber, ...clash })) : [];
    }),
    alreadyInShop: kept.flatMap((family) =>
      family.variants
        .filter((variant) => isInShop(family, variant.axes))
        .map((variant) => variant.rowNumber),
    ),
    newFamilies: kept.map((family) => ({
      ...family,
      variants: family.variants.filter((variant) => !isInShop(family, variant.axes)),
    })),
  };
}
