import { insertCatalogueRow } from "../../../../tests/helpers/catalogueRows";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { BillingService } from "../BillingService";
import { InventoryService } from "../InventoryService";
import { SearchService } from "./SearchService";

/**
 * Spec 002 T097 (OD-8): the 90-day sales ranking is rebuilt when the shop's business date changes,
 * at the first search after midnight shop time, so old sales drop out without a restart.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const NOON = new Date("2026-11-29T12:00:00+05:30");

function shop() {
  const testDb = createTestDb();
  const elbow = new InventoryService(testDb.db, testDb.ctx).createItem({
    name: "Elbow 1 inch",
    unit: "pcs",
    pricePaise: 4_500,
    openingQtyMilli: 10_000,
  }).item;
  let now = NOON;
  const search = new SearchService(testDb.db, testDb.ctx, { now: () => now });
  return { testDb, elbow, search, setNow: (next: Date) => (now = next) };
}

const statRows = (testDb: ITestDb) =>
  (
    testDb.sqlite.prepare("select count(*) as rowCount from item_sales_stat").get() as {
      rowCount: number;
    }
  ).rowCount;

describe("the daily sales-ranking refresh (spec 002 T097)", () => {
  it("leaves the ranking alone for searches on the same business date", () => {
    const { testDb, elbow, search, setNow } = shop();
    insertCatalogueRow(testDb.sqlite, "item_sales_stat", {
      variant_id: elbow.id,
      bill_count_90d: 7,
    });

    setNow(new Date(NOON.getTime() + 11 * 60 * 60 * 1000));
    search.search("elbow");

    expect(statRows(testDb)).toBe(1);
  });

  it("rebuilds at the first search after midnight shop time, dropping sales older than 90 days", () => {
    const { testDb, elbow, search, setNow } = shop();
    new BillingService(testDb.db, testDb.ctx).saveBill(
      {
        clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000801",
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [{ itemId: elbow.id, quantityMilli: 1_000, ratePaise: 4_500, lineDiscountPaise: 0 }],
      },
      new Date(NOON.getTime() - 89 * DAY_MS),
    );
    expect(statRows(testDb)).toBe(1);

    setNow(new Date(NOON.getTime() + 2 * DAY_MS));
    search.search("elbow");

    expect(statRows(testDb)).toBe(0);
  });
});
