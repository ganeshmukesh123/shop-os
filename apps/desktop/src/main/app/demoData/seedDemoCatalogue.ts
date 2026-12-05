import type { FamiliesCreateInput } from "@shopos/core";
import { DEMO_BRAND_NAMES, DEMO_CATEGORY_NAMES, DEMO_SIMPLE_ITEMS } from "./constants";
import {
  apexBaseFamily,
  COLORANT_NAMES,
  colorantFamily,
  pvcPipeFamily,
  wireFamily,
} from "./demoFamilies";
import type { DemoItemIds, IDemoServices } from "./types";

type CatalogueIds = ReadonlyMap<string, string>;

function saveCategories(services: IDemoServices): CatalogueIds {
  return new Map(
    DEMO_CATEGORY_NAMES.map((categoryName) => [
      categoryName,
      services.catalogue.saveCategory({ name: categoryName }).category.id,
    ]),
  );
}

function saveBrands(services: IDemoServices): CatalogueIds {
  return new Map(
    DEMO_BRAND_NAMES.map((brandName) => [
      brandName,
      services.catalogue.saveBrand({ name: brandName }).brand.id,
    ]),
  );
}

function listFamilyInputs(
  categoryIds: CatalogueIds,
  brandIds: CatalogueIds,
): FamiliesCreateInput[] {
  const idsOf = (categoryName: string, brandName: string) => ({
    categoryId: categoryIds.get(categoryName)!,
    brandId: brandIds.get(brandName)!,
  });
  const paintIds = idsOf("Paint", "Asian Paints");
  return [
    apexBaseFamily(paintIds),
    ...COLORANT_NAMES.map((colourName) => colorantFamily(colourName, paintIds)),
    pvcPipeFamily(idsOf("Plumbing", "Supreme")),
    wireFamily(idsOf("Electrical", "Havells")),
  ];
}

function createFamilies(services: IDemoServices, familyInputs: FamiliesCreateInput[]) {
  return familyInputs.flatMap((familyInput) =>
    services.families
      .create(familyInput)
      .variants.map((variant) => [variant.displayName ?? "", variant.id] as const),
  );
}

function createSimpleItems(services: IDemoServices) {
  return DEMO_SIMPLE_ITEMS.map((simpleItem) => {
    const { item } = services.inventory.createItem(simpleItem);
    return [item.name, item.id] as const;
  });
}

/** Categories, brands, the four families and the simple items; returns every item's id by name. */
export function seedDemoCatalogue(services: IDemoServices): DemoItemIds {
  const familyInputs = listFamilyInputs(saveCategories(services), saveBrands(services));
  return new Map([...createFamilies(services, familyInputs), ...createSimpleItems(services)]);
}
