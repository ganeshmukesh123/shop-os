import type { NewVariantInput } from "@shopos/core";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { FamilyService } from "../../services/families";
import { InventoryService } from "../../services/InventoryService";
import { MergeService } from "../../services/merge";
import { SearchService } from "../../services/search";
import { VariantCodesService } from "../../services/variantCodes";
import { ItemListRepository } from "./ItemListRepository";

/** Spec 021 T001 and T009: the four tile counts and the paged rows of each tile (research D10). */
let testDb: ITestDb;
let inventory: InventoryService;

beforeEach(() => {
  testDb = createTestDb();
  inventory = new InventoryService(testDb.db, testDb.ctx);
});

const repository = () => new ItemListRepository(testDb.db, testDb.ctx);

function addItem(name: string, openingQtyMilli = 5_000) {
  return inventory.createItem({ name, unit: "pcs", pricePaise: 3_500, openingQtyMilli }).item;
}

const itemCodeOf = (itemId: string): string =>
  (
    testDb.sqlite.prepare("select item_code from item_variant where id = ?").get(itemId) as {
      item_code: string;
    }
  ).item_code;

const paintPack = (base: string): NewVariantInput => ({
  axes: { base_type: base, pack_size: "1 L" },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 32_000,
  openingQtyMilli: 6_000,
  sealedPackOnly: false,
  isSerialTracked: false,
});

/** Apex Exterior Emulsion: 3 base paints in 1 L, each with 6 pcs. */
function addPaintFamily() {
  const search = new SearchService(testDb.db, testDb.ctx);
  return new FamilyService(testDb.db, testDb.ctx, search).create({
    family: {
      name: "Apex Exterior Emulsion",
      kind: "general",
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants: ["APX1", "APX2", "APX99"].map(paintPack),
  });
}

/** Anchor switch 6A and Teflon Tape active, Putty Knife at -1 pcs, Tube Light inactive, a merged copy. */
function buildShop() {
  addItem("Anchor switch 6A");
  addItem("Teflon Tape");
  const puttyKnife = addItem("Putty Knife", 0);
  inventory.adjustStock({
    itemId: puttyKnife.id,
    mode: "add",
    quantityMilli: -1_000,
    note: "sold",
  });
  const tubeLight = addItem("Tube Light 40W");
  inventory.updateItem({ id: tubeLight.id, active: false });
  const survivor = addItem("Padlock 50mm");
  const copy = addItem("Padlock 50 mm");
  const search = new SearchService(testDb.db, testDb.ctx);
  new MergeService(testDb.db, testDb.ctx, search).merge({
    survivorId: survivor.id,
    mergedId: copy.id,
    reason: "Entered twice",
  });
  addPaintFamily();
}

describe("ItemListRepository.countTiles", () => {
  it("counts active, below zero, families of two or more and inactive, never a merged item", () => {
    buildShop();

    expect(repository().countTiles()).toEqual({
      allActive: 7,
      needsCorrection: 1,
      families: 1,
      inactive: 1,
    });
  });

  it("counts nothing in an empty shop", () => {
    expect(repository().countTiles()).toEqual({
      allActive: 0,
      needsCorrection: 0,
      families: 0,
      inactive: 0,
    });
  });
});

describe("ItemListRepository.listItemRows", () => {
  const page = { limit: 200, offset: 0 };
  const names = (tile: "allActive" | "needsCorrection" | "families" | "inactive") =>
    repository()
      .listItemRows({ tile, ...page })
      .rows.map((row) => row.name);

  it("lists each tile's items by name, ignoring case", () => {
    buildShop();

    expect(names("needsCorrection")).toEqual(["Putty Knife"]);
    expect(names("inactive")).toEqual(["Tube Light 40W"]);
    expect(names("families")).toHaveLength(3);
    expect(names("allActive")).toHaveLength(7);
    expect(names("allActive")[0]).toBe("Anchor switch 6A");
  });

  it("gives each row its code, unit, price, stock and warnings", () => {
    buildShop();

    const puttyKnife = repository()
      .listItemRows({ tile: "needsCorrection", ...page })
      .rows.at(0);

    expect(puttyKnife).toMatchObject({
      kind: "item",
      name: "Putty Knife",
      unit: "pcs",
      allowsDecimal: false,
      pricePaise: 3_500,
      stockMilli: -1_000,
      isActive: true,
      needsCorrection: true,
    });
    expect(puttyKnife?.kind === "item" && puttyKnife.itemCode).toMatch(/^ITM-/);
  });

  it("pages the tile and counts the whole tile in total (analyze A1)", () => {
    ["Bolt", "Nut", "Washer"].forEach((name) => addItem(name));

    const secondPage = repository().listItemRows({ tile: "allActive", limit: 2, offset: 2 });

    expect(secondPage.rows.map((row) => row.name)).toEqual(["Washer"]);
    expect(secondPage.total).toBe(3);
  });
});

describe("ItemListRepository rows by id (spec 021 T018)", () => {
  it("keeps the order it was given and drops ids outside the tile", () => {
    const anchor = addItem("Anchor switch 6A");
    const tape = addItem("Teflon Tape");
    const tubeLight = addItem("Tube Light 40W");
    inventory.updateItem({ id: tubeLight.id, active: false });

    const rows = repository().listItemRowsByIds([tape.id, tubeLight.id, anchor.id], "allActive");

    expect(rows.map((row) => row.name)).toEqual(["Teflon Tape", "Anchor switch 6A"]);
  });
});

describe("ItemListRepository text search (spec 021 FR-007, spec 001 FR-004)", () => {
  it("finds text inside a name, ignoring case, and takes % and _ literally", () => {
    ["Teflon Tape", "Tape 50%", "PVC Pipe 12mm", "Bib Tap"].forEach((name) => addItem(name));

    const names = (query: string) =>
      repository()
        .findIdsContaining(query, "allActive")
        .map((id) => repository().listItemRowsByIds([id], "allActive")[0]?.name);

    expect(names("TAPE")).toEqual(["Tape 50%", "Teflon Tape"]);
    expect(names("mm")).toEqual(["PVC Pipe 12mm"]);
    expect(names("50%")).toEqual(["Tape 50%"]);
    expect(names("_")).toEqual([]);
  });

  it("finds an item by part of its item code or a search name, in the tile only", () => {
    const bibTap = addItem("Bib Tap Brass 15mm");
    const tubeLight = addItem("Tube Light 40W");
    inventory.updateItem({ id: bibTap.id, active: false });
    new VariantCodesService(testDb.db, testDb.ctx).setSearchNames({
      variantIds: [bibTap.id],
      names: [{ name: "nal", language: "hinglish", kind: "alias" }],
    });

    expect(repository().findIdsContaining("NAL", "inactive")).toEqual([bibTap.id]);
    expect(repository().findIdsContaining(itemCodeOf(bibTap.id), "inactive")).toEqual([bibTap.id]);
    expect(repository().findIdsContaining("nal", "allActive")).toEqual([]);
    expect(repository().findIdsContaining(itemCodeOf(tubeLight.id), "inactive")).toEqual([]);
  });

  it("lists every item in the tile with its family, without binding one value per item", () => {
    const anchor = addItem("Anchor switch 6A");
    const tubeLight = addItem("Tube Light 40W");
    inventory.updateItem({ id: tubeLight.id, active: false });

    expect([...repository().familyIdByItemInTile("allActive")]).toEqual([
      [anchor.id, anchor.familyId],
    ]);
    expect([...repository().familyIdByItemInTile("inactive").keys()]).toEqual([tubeLight.id]);
  });
});
