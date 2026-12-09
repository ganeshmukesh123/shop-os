import type { ISearchResult } from "@shopos/core";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { InventoryService } from "../InventoryService";
import { FamilyService } from "../families";
import { SearchService } from "../search";
import { VariantCodesService } from "../variantCodes";
import { ItemListService } from "./ItemListService";

/** Spec 021 T019: the Items list searches through the bill's search index (research D2). */
let testDb: ITestDb;
let inventory: InventoryService;

beforeEach(() => {
  testDb = createTestDb();
  inventory = new InventoryService(testDb.db, testDb.ctx);
});

const addItem = (name: string, openingQtyMilli = 5_000) =>
  inventory.createItem({ name, unit: "pcs", pricePaise: 3_500, openingQtyMilli }).item;

const itemCodeOf = (itemId: string): string =>
  (
    testDb.sqlite.prepare("select item_code from item_variant where id = ?").get(itemId) as {
      item_code: string;
    }
  ).item_code;

/** Built after the items exist, as the app builds it at start. */
function itemListWithSearch() {
  const search = new SearchService(testDb.db, testDb.ctx);
  return new ItemListService(testDb.db, testDb.ctx, search);
}

/** A search index that answers with these variant ids, best first. */
const rankedAs = (variantIds: readonly string[]) => ({
  searchVariants: (): ISearchResult[] =>
    variantIds.map((id) => ({ kind: "variant", id, tier: "prefix", billCount90d: 0 })),
});

const namesFor = (
  itemList: ItemListService,
  query: string,
  tile: "allActive" | "needsCorrection" | "inactive" = "allActive",
) =>
  itemList
    .listRows({ tile, view: "flat", query, limit: 200, offset: 0 })
    .rows.map((row) => row.name);

describe("ItemListService search (spec 021 US2, FR-007)", () => {
  it("finds an item by a search name: nal finds Bib Tap Brass 15mm", () => {
    const bibTap = addItem("Bib Tap Brass 15mm");
    addItem("Teflon Tape");
    new VariantCodesService(testDb.db, testDb.ctx).setSearchNames({
      variantIds: [bibTap.id],
      names: [{ name: "nal", language: "hinglish", kind: "alias" }],
    });

    expect(namesFor(itemListWithSearch(), "nal")).toEqual(["Bib Tap Brass 15mm"]);
  });

  it("finds an item by its item code", () => {
    const anchor = addItem("Anchor switch 6A");
    addItem("Teflon Tape");

    expect(namesFor(itemListWithSearch(), itemCodeOf(anchor.id))).toEqual(["Anchor switch 6A"]);
  });

  it("finds text inside a word, after the index's matches: mm finds PVC Pipe 12mm (spec 001 FR-004)", () => {
    addItem("Standpipe Clamp");
    addItem("PVC Pipe 12mm");

    expect(namesFor(itemListWithSearch(), "mm")).toEqual(["PVC Pipe 12mm"]);
    expect(namesFor(itemListWithSearch(), "pipe")).toEqual(["PVC Pipe 12mm", "Standpipe Clamp"]);
  });

  it("keeps the search index's order", () => {
    const anchor = addItem("Anchor switch 6A");
    const tape = addItem("Teflon Tape");
    const itemList = new ItemListService(testDb.db, testDb.ctx, rankedAs([tape.id, anchor.id]));

    expect(namesFor(itemList, "zz")).toEqual(["Teflon Tape", "Anchor switch 6A"]);
  });

  it("answers no rows and a total of 0 when nothing matches", () => {
    addItem("Teflon Tape");

    const page = itemListWithSearch().listRows({
      tile: "allActive",
      view: "flat",
      query: "hinge",
      limit: 200,
      offset: 0,
    });

    expect(page).toEqual({ rows: [], total: 0, itemTotal: 0 });
  });

  it("pages 40,000 matches without one SQL value per match (SQLite takes at most 32,766)", () => {
    const tape = addItem("Teflon Tape");
    const unknownIds = Array.from({ length: 40_000 }, (unusedSlot, index) => `gone-${index}`);
    const itemList = new ItemListService(testDb.db, testDb.ctx, rankedAs([...unknownIds, tape.id]));

    const page = itemList.listRows({
      tile: "allActive",
      view: "flat",
      query: "t",
      limit: 200,
      offset: 0,
    });

    expect(page.rows.map((row) => row.name)).toEqual(["Teflon Tape"]);
    expect(page.total).toBe(1);
  });

  it("keeps only the matches in the chosen tile", () => {
    const puttyKnife = addItem("Putty Knife", 0);
    addItem("Putty Blade");
    inventory.adjustStock({
      itemId: puttyKnife.id,
      mode: "add",
      quantityMilli: -1_000,
      note: "sold",
    });

    expect(namesFor(itemListWithSearch(), "putty", "needsCorrection")).toEqual(["Putty Knife"]);
  });

  it("searches inactive items by name, item code and search name, though the index holds active items only", () => {
    addItem("Tube Light 20W");
    const tubeLight = addItem("Tube Light 40W");
    inventory.updateItem({ id: tubeLight.id, active: false });
    new VariantCodesService(testDb.db, testDb.ctx).setSearchNames({
      variantIds: [tubeLight.id],
      names: [{ name: "batti", language: "hinglish", kind: "alias" }],
    });
    const itemList = itemListWithSearch();

    expect(namesFor(itemList, "tube", "inactive")).toEqual(["Tube Light 40W"]);
    expect(namesFor(itemList, itemCodeOf(tubeLight.id), "inactive")).toEqual(["Tube Light 40W"]);
    expect(namesFor(itemList, "batti", "inactive")).toEqual(["Tube Light 40W"]);
  });

  it("pages the matches and counts them all", () => {
    ["Tape 1", "Tape 2", "Tape 3"].forEach((name) => addItem(name));

    const page = itemListWithSearch().listRows({
      tile: "allActive",
      view: "flat",
      query: "tape",
      limit: 2,
      offset: 2,
    });

    expect(page.rows).toHaveLength(1);
    expect(page.total).toBe(3);
  });

  it("lists only the matching items of a family, not the whole family (research D2)", () => {
    const pack = (base: string) => ({
      axes: { base_type: base, pack_size: "4 L" },
      baseUom: "pcs",
      allowDecimal: false,
      sellingPricePaise: 142_000,
      openingQtyMilli: 2_000,
      sealedPackOnly: false,
      isSerialTracked: false,
    });
    new FamilyService(testDb.db, testDb.ctx, new SearchService(testDb.db, testDb.ctx)).create({
      family: {
        name: "Apex Exterior Emulsion",
        kind: "general",
        spec: {},
        axisKeys: ["base_type", "pack_size"],
      },
      variants: [pack("APX2"), pack("BASE9")],
    });

    expect(namesFor(itemListWithSearch(), "apx2")).toEqual([expect.stringContaining("APX2")]);
  });
});
