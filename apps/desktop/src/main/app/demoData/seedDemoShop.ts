import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { BillingService } from "../../services/BillingService";
import { CatalogueService } from "../../services/catalogue";
import { FamilyService } from "../../services/families";
import { InventoryService } from "../../services/InventoryService";
import { SearchService } from "../../services/search";
import { TintService } from "../../services/tinting";
import { VariantCodesService } from "../../services/variantCodes";
import { seedDemoBills } from "./seedDemoBills";
import { seedDemoCatalogue } from "./seedDemoCatalogue";
import { seedDemoCodesAndStock } from "./seedDemoCodesAndStock";
import { seedDemoTints } from "./seedDemoTints";
import type { IDemoSeedSummary, IDemoServices } from "./types";

function buildDemoServices(db: DB, ctx: ICtx): IDemoServices {
  // Thrown away after the seed: the app builds its own search index once the data is in
  const search = new SearchService(db, ctx);
  return {
    inventory: new InventoryService(db, ctx),
    catalogue: new CatalogueService(db, ctx),
    families: new FamilyService(db, ctx, search),
    variantCodes: new VariantCodesService(db, ctx),
    tints: new TintService(db, ctx),
    billing: new BillingService(db, ctx),
  };
}

function hasItems(services: IDemoServices): boolean {
  const { total } = services.inventory.listItems({ includeInactive: true, limit: 1, offset: 0 });
  return total > 0;
}

/**
 * Dev only (`pnpm dev:demo`): fills an empty shop with a demo hardware and paint shop through
 * the same services the counter uses, so every flow has data to show. A shop that already has
 * items is left alone. Each step commits on its own; if one fails, delete the demo database.
 *
 *   catalogue + families + items --> codes + stock --> tints --> 8 bills --> draft
 */
export function seedDemoShop(db: DB, ctx: ICtx, seedTime: Date): IDemoSeedSummary {
  const services = buildDemoServices(db, ctx);
  const isShopInUse = hasItems(services);
  if (isShopInUse) {
    return { isSeeded: false };
  }
  const itemIds = seedDemoCatalogue(services);
  seedDemoCodesAndStock(services, itemIds);
  const { formulaIds, machineShadeIds } = seedDemoTints(services, itemIds);
  seedDemoBills({ services, itemIds, formulaIds, machineShadeIds }, seedTime);
  return { isSeeded: true };
}
