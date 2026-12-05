import { CatalogueService } from "../../src/main/services/catalogue";
import { ImportService } from "../../src/main/services/import";
import { TintService } from "../../src/main/services/tinting";
import { tintShop } from "./tintShop";

/**
 * Quickstart scenario 3's shop with an importer reading `csv` (spec 002 FR-013). The base paint
 * Royale belongs to the brand Asian Paints unless `royaleBrand` says otherwise (owner decision C:
 * a library shade's brand is its base paint family's brand).
 */
export function shadeImportShop(csv: string, options: { royaleBrand?: string | null } = {}) {
  const shop = tintShop();
  const { db, ctx } = shop.testDb;
  const catalogue = new CatalogueService(db, ctx);
  const royaleBrand = options.royaleBrand === undefined ? "Asian Paints" : options.royaleBrand;
  const brandId = royaleBrand ? catalogue.saveBrand({ name: royaleBrand }).brand.id : null;
  const hasBrand = brandId !== null;
  if (hasBrand) {
    shop.families.update({ id: shop.royale.id, brandId });
  }
  const imports = new ImportService(db, ctx, { readFile: () => new TextEncoder().encode(csv) });
  return { ...shop, brandId, catalogue, imports, tints: new TintService(db, ctx) };
}
