import { insertCatalogueRow } from "../../../../tests/helpers/catalogueRows";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { InventoryService } from "../InventoryService";
import { MergeService } from "./MergeService";

/**
 * Spec 002 T042, research D6 step 3: the merge log records the balance at each location, and a
 * transfer (one movement with both a from and a to location) counts at both of its ends.
 */
const idOf = (testDb: ITestDb, sqlText: string, value: string) =>
  (testDb.sqlite.prepare(sqlText).get(value) as { id: string }).id;

function shopWithTransfer() {
  const testDb = createTestDb();
  const inventory = new InventoryService(testDb.db, testDb.ctx);
  const create = (name: string, openingQtyMilli: number) =>
    inventory.createItem({ name, unit: "pcs", pricePaise: 12_000, openingQtyMilli }).item;
  const survivor = create("PVC Pipe 1 inch", 10_000);
  const merged = create("Pipe PVC one inch", 4_000);
  const godown = insertCatalogueRow(testDb.sqlite, "location", { name: "Godown", kind: "godown" });
  const shopFloor = idOf(testDb, "select id from location where kind = ?", "shop_floor");
  insertCatalogueRow(testDb.sqlite, "movement_type", { code: "transfer", direction: "both" });
  testDb.sqlite
    .prepare(
      `insert into stock_movement (id, business_id, shop_id, created_at, updated_at, variant_id, movement_type,
         qty_base_milli, from_location_id, to_location_id, occurred_at, device_id)
       values ('to-godown', ?, ?, 1, 1, ?, 'transfer', 1000, ?, ?, 1, 'device')`,
    )
    .run(testDb.ctx.businessId, testDb.ctx.shopId, merged.id, shopFloor, godown);
  const merges = new MergeService(testDb.db, testDb.ctx);
  return { testDb, survivor, merged, merges, shopFloor, godown };
}

const stockOf = (testDb: ITestDb, variantId: string) =>
  (
    testDb.sqlite.prepare("select stock_milli from item_variant where id = ?").get(variantId) as {
      stock_milli: number;
    }
  ).stock_milli;

describe("MergeService.merge: a transfer before the merge (spec 002 T042)", () => {
  it("logs 3 on the shop floor and 1 in the godown for 4 in, 1 moved to the godown", () => {
    const { testDb, survivor, merged, merges, shopFloor, godown } = shopWithTransfer();

    const { mergeLog } = merges.merge({
      survivorId: survivor.id,
      mergedId: merged.id,
      reason: "Entered twice",
    });

    const movedByLocation = Object.fromEntries(
      mergeLog.moved.map((move) => [move.locationId, move.qtyMilli]),
    );
    expect(movedByLocation).toEqual({ [shopFloor]: 3_000, [godown]: 1_000 });
    expect([stockOf(testDb, survivor.id), stockOf(testDb, merged.id)]).toEqual([14_000, 0]);
  });
});
