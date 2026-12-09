import type { ItemListView, ItemTile, NewVariantInput } from "@shopos/core";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { FamilyService } from "../families";
import { InventoryService } from "../InventoryService";
import { SearchService } from "../search";
import { VariantCodesService } from "../variantCodes";
import { FamilyRowRepository } from "../../repositories/FamilyRowRepository";
import { ItemListService } from "./ItemListService";

/** Spec 021 T026: the By family view, the Families tile and a search inside a family. */
let testDb: ITestDb;

beforeEach(() => {
  testDb = createTestDb();
});

const paintPack = (base: string): NewVariantInput => ({
  axes: { base_type: base, pack_size: "4 L" },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 142_000,
  openingQtyMilli: 2_000,
  sealedPackOnly: false,
  isSerialTracked: false,
});

/** Anchor switch 6A, and Apex Exterior Emulsion in APX1 and APX2 4 L. */
function buildShop() {
  new InventoryService(testDb.db, testDb.ctx).createItem({
    name: "Anchor switch 6A",
    unit: "pcs",
    pricePaise: 3_500,
    openingQtyMilli: 5_000,
  });
  const search = new SearchService(testDb.db, testDb.ctx);
  return new FamilyService(testDb.db, testDb.ctx, search).create({
    family: {
      name: "Apex Exterior Emulsion",
      kind: "general",
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants: [paintPack("APX1"), paintPack("APX2")],
  });
}

function listRows(view: ItemListView, tile: ItemTile = "allActive", query?: string) {
  const search = new SearchService(testDb.db, testDb.ctx);
  return new ItemListService(testDb.db, testDb.ctx, search).listRows({
    tile,
    view,
    query,
    limit: 200,
    offset: 0,
  });
}

const rowNames = (page: ReturnType<typeof listRows>) =>
  page.rows.map((row) => `${row.kind}: ${row.name}`);

describe("ItemListService views (spec 021 US3)", () => {
  it("folds a family into one row By family, and lists its items in the Flat list", () => {
    buildShop();

    expect(rowNames(listRows("byFamily"))).toEqual([
      "item: Anchor switch 6A",
      "family: Apex Exterior Emulsion",
    ]);
    expect(listRows("flat").total).toBe(3);
  });

  it("finds APX2 inside the family and points the family row at it (SC-004)", () => {
    const { variants } = buildShop();
    const apx2 = variants[1]!;
    new VariantCodesService(testDb.db, testDb.ctx).setSearchNames({
      variantIds: [apx2.id],
      names: [{ name: "apx two", language: "en", kind: "alias" }],
    });

    const page = listRows("byFamily", "allActive", "apx two");

    expect(page.rows).toMatchObject([
      { kind: "family", name: "Apex Exterior Emulsion", matchedVariantId: apx2.id },
    ]);
    expect(page.total).toBe(1);
  });

  it("lists family rows only under Families, whatever the view (T034)", () => {
    buildShop();

    expect(rowNames(listRows("flat", "families"))).toEqual(["family: Apex Exterior Emulsion"]);
    expect(rowNames(listRows("flat", "families", "apex"))).toEqual([
      "family: Apex Exterior Emulsion",
    ]);
  });

  it("counts the items inside the rows: 3 items in 2 rows By family", () => {
    buildShop();

    expect(listRows("byFamily")).toMatchObject({ total: 2, itemTotal: 3 });
    expect(listRows("flat")).toMatchObject({ total: 3, itemTotal: 3 });
    expect(listRows("byFamily", "allActive", "apex")).toMatchObject({ total: 1, itemTotal: 2 });
  });

  it("folds a broad search By family without one SQL value per match", () => {
    const { variants } = buildShop();
    const unknownIds = Array.from({ length: 40_000 }, (unusedSlot, index) => `gone-${index}`);
    const rankedIds = [...unknownIds, variants[0]!.id, variants[1]!.id];
    const search = {
      searchVariants: () =>
        rankedIds.map((id) => ({
          kind: "variant" as const,
          id,
          tier: "prefix" as const,
          billCount90d: 0,
        })),
    };

    const page = new ItemListService(testDb.db, testDb.ctx, search).listRows({
      tile: "allActive",
      view: "byFamily",
      query: "a",
      limit: 200,
      offset: 0,
    });

    expect(rowNames(page)).toEqual(["family: Apex Exterior Emulsion", "item: Anchor switch 6A"]);
  });

  it("reads full family rows for the page only, not for every family that matched", () => {
    buildShop();
    const readFamilyRows = vi.spyOn(FamilyRowRepository.prototype, "familyRowsFor");

    const page = new ItemListService(testDb.db, testDb.ctx, {
      searchVariants: () => [],
    }).listRows({ tile: "allActive", view: "byFamily", query: "a", limit: 1, offset: 1 });

    expect(rowNames(page)).toEqual(["family: Apex Exterior Emulsion"]);
    expect(page.total).toBe(2);
    expect(readFamilyRows.mock.calls.map(([familyIds]) => familyIds.length)).toEqual([1]);
    readFamilyRows.mockRestore();
  });
});
