import type { IItemListFamilyRow, NewVariantInput } from "@shopos/core";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { FamilyService } from "../../services/families";
import { InventoryService } from "../../services/InventoryService";
import { SearchService } from "../../services/search";
import { FamilyRowRepository } from "./FamilyRowRepository";

/** Spec 021 T024: the By family view folds a family of 2 or more items into one row (D1). */
let testDb: ITestDb;
let inventory: InventoryService;

beforeEach(() => {
  testDb = createTestDb();
  inventory = new InventoryService(testDb.db, testDb.ctx);
});

const repository = () => new FamilyRowRepository(testDb.db, testDb.ctx);
const FIRST_PAGE = { limit: 200, offset: 0 };

function addItem(name: string) {
  return inventory.createItem({ name, unit: "pcs", pricePaise: 3_500, openingQtyMilli: 5_000 })
    .item;
}

const paintPack = (base: string, sellingPricePaise: number): NewVariantInput => ({
  axes: { base_type: base, pack_size: "1 L" },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise,
  openingQtyMilli: 6_000,
  sealedPackOnly: false,
  isSerialTracked: false,
});

/** Apex Exterior Emulsion: APX1 ₹320, APX2 ₹350, APX99 ₹380, each 6 pcs in 1 L. */
function addPaintFamily() {
  const search = new SearchService(testDb.db, testDb.ctx);
  return new FamilyService(testDb.db, testDb.ctx, search).create({
    family: {
      name: "Apex Exterior Emulsion",
      kind: "general",
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants: [paintPack("APX1", 32_000), paintPack("APX2", 35_000), paintPack("APX99", 38_000)],
  });
}

const APEX_ROW: Omit<IItemListFamilyRow, "familyId"> = {
  kind: "family",
  name: "Apex Exterior Emulsion",
  axes: [
    { key: "base_type", valueCount: 3 },
    { key: "pack_size", valueCount: 1 },
  ],
  itemCount: 3,
  minPricePaise: 32_000,
  maxPricePaise: 38_000,
  stockMilli: 18_000,
  unit: "pcs",
  needsCorrectionCount: 0,
  matchedVariantId: null,
};

const rowNames = (rows: readonly { kind: string; name: string }[]) =>
  rows.map((row) => `${row.kind}: ${row.name}`);

describe("FamilyRowRepository.listFamilyRows (spec 021 T024)", () => {
  it("folds a family into one row among the items, by name", () => {
    addItem("Teflon Tape");
    addItem("Anchor switch 6A");
    const { family } = addPaintFamily();

    const page = repository().listFamilyRows({ tile: "allActive", ...FIRST_PAGE });

    expect(rowNames(page.rows)).toEqual([
      "item: Anchor switch 6A",
      "family: Apex Exterior Emulsion",
      "item: Teflon Tape",
    ]);
    expect(page.rows[1]).toEqual({ ...APEX_ROW, familyId: family.id });
    expect(page.total).toBe(3);
  });

  it("pages rows, not items: the family on page 2 still holds all its items", () => {
    addItem("Anchor switch 6A");
    addItem("Teflon Tape");
    addPaintFamily();

    const page = repository().listFamilyRows({ tile: "allActive", limit: 1, offset: 1 });

    expect(page.rows).toMatchObject([{ kind: "family", itemCount: 3 }]);
    expect(page.total).toBe(3);
  });

  it("shows a family with one item left in the tile as that item", () => {
    const { variants } = addPaintFamily();
    variants.slice(1).forEach((variant) => inventory.updateItem({ id: variant.id, active: false }));

    const page = repository().listFamilyRows({ tile: "allActive", ...FIRST_PAGE });

    expect(page.rows).toMatchObject([{ kind: "item", id: variants[0]!.id }]);
  });

  it("counts the family's items below zero, and adds their stock into the total", () => {
    const { variants } = addPaintFamily();
    inventory.adjustStock({
      itemId: variants[0]!.id,
      mode: "add",
      quantityMilli: -8_000,
      note: "sold",
    });

    const familyRow = repository().listFamilyRows({ tile: "allActive", ...FIRST_PAGE }).rows[0];

    expect(familyRow).toMatchObject({ needsCorrectionCount: 1, stockMilli: 10_000 });
  });

  it("lists family rows only under the Families tile", () => {
    addItem("Anchor switch 6A");
    addPaintFamily();

    const page = repository().listFamilyRows({ tile: "families", ...FIRST_PAGE });

    expect(rowNames(page.rows)).toEqual(["family: Apex Exterior Emulsion"]);
  });
});

describe("FamilyRowRepository.familyRowsFor (spec 021 T026, a search inside a family)", () => {
  it("gives the row of each family with 2 or more items in the tile", () => {
    const { family } = addPaintFamily();
    const single = addItem("Anchor switch 6A");

    const rows = repository().familyRowsFor([family.id, single.familyId!], "allActive");

    expect([...rows.keys()]).toEqual([family.id]);
  });

  it("reads 40,000 family ids in chunks, so SQLite's limit of 32,766 values is never reached", () => {
    const { family } = addPaintFamily();
    const unknownIds = Array.from({ length: 40_000 }, (unusedSlot, index) => `gone-${index}`);

    const rows = repository().familyRowsFor([...unknownIds, family.id], "allActive");

    expect([...rows.keys()]).toEqual([family.id]);
  });
});
