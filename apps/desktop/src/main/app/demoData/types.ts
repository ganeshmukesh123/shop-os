import type { BillingService } from "../../services/BillingService";
import type { CatalogueService } from "../../services/catalogue";
import type { FamilyService } from "../../services/families";
import type { InventoryService } from "../../services/InventoryService";
import type { TintService } from "../../services/tinting";
import type { VariantCodesService } from "../../services/variantCodes";

/** The services the demo seed writes through, so every row obeys the same rules as the counter. */
export interface IDemoServices {
  inventory: InventoryService;
  catalogue: CatalogueService;
  families: FamilyService;
  variantCodes: VariantCodesService;
  tints: TintService;
  billing: BillingService;
}

/** Item name as shown on screen ("Apex White 1 L") to its variant id. */
export type DemoItemIds = ReadonlyMap<string, string>;

export interface IDemoSimpleItem {
  name: string;
  unit: string;
  pricePaise: number;
  openingQtyMilli: number;
}

export interface IDemoSeedSummary {
  /** False when the shop already had items, so nothing was written. */
  isSeeded: boolean;
}

/** The current formula of each demo shade, by shade name ("Sky Blue"). */
export type DemoFormulaIds = ReadonlyMap<string, string>;

/** Machine-tinted library shade ids by normalised code ("7241"). */
export type DemoMachineShadeIds = ReadonlyMap<string, string>;
