import { checkInvariant, signedQuantityMilli } from "@shopos/core";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { seedDemoShop } from "./seedDemoShop";

// 10:00 UTC on 5 Dec 2026 is 15:30 in the shop (IST); the demo bills fall in the ten days before.
const SEED_TIME = new Date(Date.UTC(2026, 11, 5, 10, 0));

const countRows = (testDb: ITestDb, tableName: string, where = "1 = 1"): number =>
  (
    testDb.sqlite.prepare(`select count(*) as rowCount from ${tableName} where ${where}`).get() as {
      rowCount: number;
    }
  ).rowCount;

function findLedgerBreaks(testDb: ITestDb) {
  const cachedRows = testDb.sqlite
    .prepare("select id as itemId, stock_milli as stockMilli from item_variant")
    .all() as { itemId: string; stockMilli: number }[];
  const movementRows = testDb.sqlite
    .prepare(
      `select variant_id as itemId, qty_base_milli as qtyBaseMilli,
              from_location_id as fromLocationId, to_location_id as toLocationId
         from stock_movement`,
    )
    .all() as {
    itemId: string;
    qtyBaseMilli: number;
    fromLocationId: string | null;
    toLocationId: string | null;
  }[];
  const cachedStock = new Map(
    cachedRows.map((cachedRow) => [cachedRow.itemId, cachedRow.stockMilli]),
  );
  const signedMovements = movementRows.map((movementRow) => ({
    itemId: movementRow.itemId,
    quantityMilli: signedQuantityMilli(movementRow),
  }));
  return checkInvariant(cachedStock, signedMovements);
}

describe("seedDemoShop (dev demo data)", () => {
  it("fills an empty shop with items, families, codes, tints, bills and a draft", () => {
    const testDb = createTestDb();

    const summary = seedDemoShop(testDb.db, testDb.ctx, SEED_TIME);

    expect(summary.isSeeded).toBe(true);
    expect(countRows(testDb, "item_family", "kind = 'base_paint'")).toBe(1);
    expect(countRows(testDb, "item_family", "kind = 'colorant'")).toBe(4);
    expect(countRows(testDb, "item_variant")).toBeGreaterThan(30);
    expect(countRows(testDb, "item_variant", "is_active = 0")).toBe(1);
    expect(countRows(testDb, "item_barcode")).toBeGreaterThan(3);
    expect(countRows(testDb, "item_search_name")).toBeGreaterThan(2);
    expect(countRows(testDb, "unit_conversion")).toBeGreaterThan(0);
    expect(countRows(testDb, "tint_shade")).toBe(5);
    expect(countRows(testDb, "bill")).toBe(9);
    expect(countRows(testDb, "bill", "status = 'cancelled'")).toBe(1);
    expect(countRows(testDb, "bill_line_tint")).toBeGreaterThan(0);
    expect(countRows(testDb, "bill_line", "tint_shade_id is not null")).toBe(2);
    expect(countRows(testDb, "exception_event", "kind = 'duplicate_barcode'")).toBe(1);
    expect(countRows(testDb, "draft_bill")).toBe(1);
  });

  it("keeps stock equal to the sum of its movements for every item", () => {
    const testDb = createTestDb();

    seedDemoShop(testDb.db, testDb.ctx, SEED_TIME);

    expect(findLedgerBreaks(testDb)).toEqual([]);
  });

  it("dates every bill on or before the seed time, oldest first", () => {
    const testDb = createTestDb();

    seedDemoShop(testDb.db, testDb.ctx, SEED_TIME);

    const billTimes = (
      testDb.sqlite.prepare("select billed_at as billedAt from bill order by seq").all() as {
        billedAt: number;
      }[]
    ).map((billRow) => billRow.billedAt);
    expect(billTimes).toEqual([...billTimes].sort((first, second) => first - second));
    expect(Math.max(...billTimes)).toBeLessThanOrEqual(SEED_TIME.getTime());
  });

  it("adds nothing when the shop already has items, so a second start never doubles the data", () => {
    const testDb = createTestDb();
    seedDemoShop(testDb.db, testDb.ctx, SEED_TIME);
    const variantCount = countRows(testDb, "item_variant");

    const secondSummary = seedDemoShop(testDb.db, testDb.ctx, SEED_TIME);

    expect(secondSummary.isSeeded).toBe(false);
    expect(countRows(testDb, "item_variant")).toBe(variantCount);
    expect(countRows(testDb, "bill")).toBe(9);
  });
});
