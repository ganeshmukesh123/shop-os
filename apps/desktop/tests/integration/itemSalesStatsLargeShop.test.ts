import { rebuildItemSalesStats } from "../../src/main/repositories/SalesStatRepository";
import { BillingService } from "../../src/main/services/BillingService";
import { InventoryService } from "../../src/main/services/InventoryService";
import { createTestDb } from "../helpers/testDb";

/**
 * Spec 002 T048, PRD NFR-014 (50,000 items per shop): the start-up rebuild of the 90-day sales
 * table must work past 3,640 sold items. One INSERT of 9 values a row passes SQLite's limit of
 * 32,766 values there ("too many SQL variables"), and the counter would not start.
 */
const SOLD_ITEM_COUNT = 3_700;

describe("rebuildItemSalesStats in a large shop (spec 002 T048, NFR-014)", () => {
  it("rebuilds one row for each of 3,700 items sold in the last 90 days", () => {
    const testDb = createTestDb();
    const inventory = new InventoryService(testDb.db, testDb.ctx);
    const itemIds = Array.from(
      { length: SOLD_ITEM_COUNT },
      (_unused, itemIndex) =>
        inventory.createItem({
          name: `Screw ${String(itemIndex + 1)} mm`,
          unit: "pcs",
          pricePaise: 200,
          openingQtyMilli: 10_000,
        }).item.id,
    );
    new BillingService(testDb.db, testDb.ctx).saveBill({
      clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000003700",
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: itemIds.map((itemId) => ({
        itemId,
        quantityMilli: 1_000,
        ratePaise: 200,
        lineDiscountPaise: 0,
      })),
    });

    rebuildItemSalesStats(testDb.db, testDb.ctx);

    const { rowCount } = testDb.sqlite
      .prepare("select count(*) as rowCount from item_sales_stat where bill_count_90d = 1")
      .get() as { rowCount: number };
    expect(rowCount).toBe(SOLD_ITEM_COUNT);
  }, 60_000);
});
