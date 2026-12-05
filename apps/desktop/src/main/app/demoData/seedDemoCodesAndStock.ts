import {
  DEMO_BARCODES,
  DEMO_INACTIVE_ITEM_NAME,
  DEMO_SEARCH_NAMES,
  DEMO_SHELF_COUNT,
  DEMO_STOCK_RECEIPTS,
  WIRE_ROLL_METRES_MILLI,
} from "./constants";
import { idOf } from "./idOf";
import type { DemoItemIds, IDemoServices } from "./types";

function setBarcodes(services: IDemoServices, itemIds: DemoItemIds): void {
  DEMO_BARCODES.forEach((barcode) =>
    services.variantCodes.setBarcodes({
      variantId: idOf(itemIds, barcode.itemName),
      barcodes: [{ code: barcode.code, source: barcode.source }],
    }),
  );
}

function setSearchNames(services: IDemoServices, itemIds: DemoItemIds): void {
  DEMO_SEARCH_NAMES.forEach(({ itemName, ...searchName }) =>
    services.variantCodes.setSearchNames({
      variantIds: [idOf(itemIds, itemName)],
      names: [searchName],
    }),
  );
}

/** Every wire variant also sells by the 90 m roll. */
function setWireRolls(services: IDemoServices, itemIds: DemoItemIds): void {
  [...itemIds.entries()]
    .filter(([itemName]) => itemName.startsWith("Wire "))
    .forEach(([, variantId]) =>
      services.families.setConversions({
        variantId,
        conversions: [{ uomCode: "roll", factorMilli: WIRE_ROLL_METRES_MILLI }],
      }),
    );
}

function adjustStock(services: IDemoServices, itemIds: DemoItemIds): void {
  DEMO_STOCK_RECEIPTS.forEach((receipt) =>
    services.inventory.adjustStock({
      itemId: idOf(itemIds, receipt.itemName),
      mode: "add",
      quantityMilli: receipt.quantityMilli,
      note: receipt.note,
    }),
  );
  services.inventory.adjustStock({
    itemId: idOf(itemIds, DEMO_SHELF_COUNT.itemName),
    mode: "set",
    quantityMilli: DEMO_SHELF_COUNT.quantityMilli,
    note: DEMO_SHELF_COUNT.note,
  });
}

/** Barcodes (one shared, for the data-issues screen), aliases, roll units, stock in, one inactive item. */
export function seedDemoCodesAndStock(services: IDemoServices, itemIds: DemoItemIds): void {
  setBarcodes(services, itemIds);
  setSearchNames(services, itemIds);
  setWireRolls(services, itemIds);
  adjustStock(services, itemIds);
  services.inventory.updateItem({ id: idOf(itemIds, DEMO_INACTIVE_ITEM_NAME), active: false });
}
