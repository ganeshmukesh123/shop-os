import { insertCatalogueRow } from "../../../../tests/helpers/catalogueRows";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { InventoryService } from "../InventoryService";
import { MergeService } from "./MergeService";

/**
 * Spec 002 T042, PRD FR-ITM-009 ("merges are logged and reversible for 30 days"): a reversal gives
 * B back as it was before the merge, even when A's barcodes and search names were edited or
 * replaced meanwhile, and keeps a switched-off B switched off (research D6).
 */
function shopWithCodes(isMergedActive = true) {
  const testDb = createTestDb();
  const inventory = new InventoryService(testDb.db, testDb.ctx);
  const create = (name: string) =>
    inventory.createItem({ name, unit: "pcs", pricePaise: 12_000, openingQtyMilli: 1_000 }).item;
  const survivor = create("PVC Pipe 1 inch");
  const merged = create("Pipe PVC one inch");
  const barcodeId = insertCatalogueRow(testDb.sqlite, "item_barcode", {
    variant_id: merged.id,
    code: "B-ONLY",
    source: "shop_label",
  });
  const nameId = insertCatalogueRow(testDb.sqlite, "item_search_name", {
    variant_id: merged.id,
    name: "paipa",
    language: "hinglish",
    kind: "trade",
  });
  testDb.sqlite
    .prepare("update item_variant set is_active = ? where id = ?")
    .run(isMergedActive ? 1 : 0, merged.id);
  const merges = new MergeService(testDb.db, testDb.ctx);
  const { mergeLog } = merges.merge({
    survivorId: survivor.id,
    mergedId: merged.id,
    reason: "Entered twice",
  });
  return { testDb, survivor, merged, merges, mergeLog, barcodeId, nameId };
}

const reverse = (merges: MergeService, mergeLogId: string) =>
  merges.reverse({ mergeLogId, reason: "Not the same pipe" });

const namesOf = (testDb: ITestDb, variantId: string) =>
  testDb.sqlite
    .prepare("select name, language, kind from item_search_name where variant_id = ? order by name")
    .all(variantId);

const barcodesOf = (testDb: ITestDb, variantId: string) =>
  testDb.sqlite
    .prepare("select code, source from item_barcode where variant_id = ? order by code")
    .all(variantId);

/** What a save of A's lists does: delete every row, insert the new list under new ids. */
function replaceSurvivorCodes(testDb: ITestDb, survivorId: string) {
  testDb.sqlite.prepare("delete from item_search_name where variant_id = ?").run(survivorId);
  testDb.sqlite.prepare("delete from item_barcode where variant_id = ?").run(survivorId);
  const nameRow = { variant_id: survivorId, language: "en", kind: "alias" };
  insertCatalogueRow(testDb.sqlite, "item_search_name", { ...nameRow, name: "paipa" });
  insertCatalogueRow(testDb.sqlite, "item_search_name", { ...nameRow, name: "pipe one inch" });
  insertCatalogueRow(testDb.sqlite, "item_barcode", {
    variant_id: survivorId,
    code: "B-ONLY",
    source: "manufacturer",
  });
}

describe("MergeService.reverse restores B as it was (PRD FR-ITM-009)", () => {
  it("logs each moved barcode and name in full, as it was on B", () => {
    const { testDb, mergeLog, barcodeId, nameId, merged } = shopWithCodes();

    const logged = JSON.parse(
      (
        testDb.sqlite
          .prepare("select moved_rows_json from item_merge_log where id = ?")
          .get(mergeLog.id) as { moved_rows_json: string }
      ).moved_rows_json,
    ) as unknown[];

    expect(logged).toEqual([
      {
        table: "item_barcode",
        id: barcodeId,
        variantId: merged.id,
        code: "B-ONLY",
        source: "shop_label",
      },
      {
        table: "item_search_name",
        id: nameId,
        variantId: merged.id,
        name: "paipa",
        language: "hinglish",
        kind: "trade",
      },
    ]);
  });

  it("brings back B's name and barcode after A's lists were replaced under new ids", () => {
    const { testDb, survivor, merged, merges, mergeLog } = shopWithCodes();
    replaceSurvivorCodes(testDb, survivor.id);

    reverse(merges, mergeLog.id);

    expect(namesOf(testDb, merged.id)).toEqual([
      { name: "paipa", language: "hinglish", kind: "trade" },
    ]);
    expect(barcodesOf(testDb, merged.id)).toEqual([{ code: "B-ONLY", source: "shop_label" }]);
    expect(namesOf(testDb, survivor.id)).toEqual([
      { name: "pipe one inch", language: "en", kind: "alias" },
    ]);
    expect(barcodesOf(testDb, survivor.id)).toEqual([]);
  });

  it("restores the original text of a moved name that was edited on A", () => {
    const { testDb, merged, merges, mergeLog, nameId } = shopWithCodes();
    testDb.sqlite.prepare("update item_search_name set name = 'paip' where id = ?").run(nameId);

    reverse(merges, mergeLog.id);

    expect(namesOf(testDb, merged.id)).toEqual([
      { name: "paipa", language: "hinglish", kind: "trade" },
    ]);
  });

  it("keeps a B that was switched off before the merge switched off after the reversal", () => {
    const { testDb, merged, merges, mergeLog } = shopWithCodes(false);

    reverse(merges, mergeLog.id);

    const variant = testDb.sqlite
      .prepare("select is_active, merged_into_id from item_variant where id = ?")
      .get(merged.id);
    expect(variant).toEqual({ is_active: 0, merged_into_id: null });
  });
});
