import { buildAxisSignature, type IImportFamily } from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import type { Ctx } from "../../db/seed";
import { ImportRepository } from "../../repositories/ImportRepository";
import { CatalogueService } from "../catalogue";
import { FamilyService } from "../families";

/** A brand or category by name, made if the shop does not have it yet. */
function idByName(
  catalogue: CatalogueService,
  kind: "brand" | "category",
  name: string | null,
): string | undefined {
  if (!name) return undefined;
  const lower = name.toLowerCase();
  if (kind === "brand") {
    const found = catalogue.listBrands().brands.find((brand) => brand.name.toLowerCase() === lower);
    return found?.id ?? catalogue.saveBrand({ name }).brand.id;
  }
  const found = catalogue
    .listCategories()
    .categories.find((category) => category.name.toLowerCase() === lower);
  return found?.id ?? catalogue.saveCategory({ name }).category.id;
}

/** A variant as families.create takes it: the import's row number and HSN are not fields there. */
const asNewVariant = ({
  rowNumber: _row,
  hsnCode: _hsn,
  ...variant
}: IImportFamily["variants"][number]) => ({ ...variant, isSerialTracked: false });

/** The family's rows to save: not ones the shop has, and of identical rows only the first. */
function newVariantsOf(family: IImportFamily, existingKeys: ReadonlySet<string>) {
  const lowerName = family.name.toLowerCase();
  const signatures = family.variants.map((variant) => buildAxisSignature(variant.axes));
  return family.variants
    .filter((_variant, variantIndex) => {
      const signature = signatures[variantIndex]!;
      const isFirst = signatures.indexOf(signature) === variantIndex;
      return isFirst && !existingKeys.has(`${lowerName}|${signature}`);
    })
    .map(asNewVariant);
}

/**
 * Inside the caller's transaction (spec 002 T076): each family's new variants, added to the
 * shop's family of that name or as a new family. Variants the shop already has are skipped.
 */
export function commitFamilies(
  handle: Handle,
  ctx: Ctx,
  families: readonly IImportFamily[],
): { familiesCreated: number; variantsCreated: number } {
  // FamilyService opens its own transactions; on this handle they nest as savepoints
  const familyService = new FamilyService(handle as unknown as DB, ctx);
  const catalogue = new CatalogueService(handle as unknown as DB, ctx);
  const existing = new ImportRepository(handle, ctx).existing();
  const totals = { familiesCreated: 0, variantsCreated: 0 };
  families.forEach((family) => {
    const lowerName = family.name.toLowerCase();
    const variants = newVariantsOf(family, existing.keys);
    if (variants.length === 0) return;
    const familyId = existing.familyIdByName.get(lowerName);
    if (familyId) {
      familyService.addVariants({ familyId, variants });
    } else {
      const brandId = idByName(catalogue, "brand", family.brandName);
      const categoryId = idByName(catalogue, "category", family.categoryName);
      familyService.create({
        family: {
          name: family.name,
          kind: family.kind,
          spec: {},
          axisKeys: family.axisKeys,
          ...(brandId ? { brandId } : {}),
          ...(categoryId ? { categoryId } : {}),
        },
        variants,
      });
      totals.familiesCreated += 1;
    }
    totals.variantsCreated += variants.length;
  });
  return totals;
}
