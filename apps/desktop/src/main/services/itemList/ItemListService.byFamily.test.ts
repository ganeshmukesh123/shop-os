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

function listRows(view: ItemListView, tile: ItemTile = "allActive", query?: string, limit = 200) {
  const search = new SearchService(testDb.db, testDb.ctx);
  return new ItemListService(testDb.db, testDb.ctx, search).listRows({
    tile,
    view,
    query,
    limit,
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

  it("counts items across every tile, partial-family search, and paged responses", () => {
    const { family, variants } = buildShop();
    const search = new SearchService(testDb.db, testDb.ctx);
    const families = new FamilyService(testDb.db, testDb.ctx, search);
    const inventory = new InventoryService(testDb.db, testDb.ctx);

    expect(listRows("byFamily")).toMatchObject({ total: 2, itemTotal: 3 });
    expect(listRows("flat")).toMatchObject({ total: 3, itemTotal: 3 });
    expect(listRows("byFamily", "families")).toMatchObject({ total: 1, itemTotal: 2 });
    expect(listRows("flat", "families")).toMatchObject({ total: 1, itemTotal: 2 });

    // Partial match inside a family: By family counts the family's items, Flat counts matched items
    new VariantCodesService(testDb.db, testDb.ctx).setSearchNames({
      variantIds: [variants[1]!.id],
      names: [{ name: "apx two", language: "en", kind: "alias" }],
    });
    expect(listRows("byFamily", "allActive", "apx two")).toMatchObject({ total: 1, itemTotal: 2 });
    expect(listRows("flat", "allActive", "apx two")).toMatchObject({ total: 1, itemTotal: 1 });

    // Pagination preserves full totals even when limit < total
    const pagedTile = listRows("byFamily", "allActive", undefined, 1);
    expect(pagedTile.rows).toHaveLength(1);
    expect(pagedTile).toMatchObject({ total: 2, itemTotal: 3 });
    const pagedSearch = listRows("byFamily", "allActive", "a", 1);
    expect(pagedSearch.rows).toHaveLength(1);
    expect(pagedSearch).toMatchObject({ total: 2, itemTotal: 3 });

    // Needs correction: 2 of 3 family items below zero -> itemTotal: 2 in 1 family row
    families.addVariants({ familyId: family.id, variants: [paintPack("APX3")] });
    inventory.adjustStock({
      itemId: variants[0]!.id,
      mode: "add",
      quantityMilli: -5_000,
      note: "Sold",
    });
    inventory.adjustStock({
      itemId: variants[1]!.id,
      mode: "add",
      quantityMilli: -5_000,
      note: "Sold",
    });
    expect(listRows("byFamily", "needsCorrection")).toMatchObject({ total: 1, itemTotal: 2 });
    expect(listRows("flat", "needsCorrection")).toMatchObject({ total: 2, itemTotal: 2 });

    // Inactive: 2 inactive family items + 1 lone inactive item -> 3 items in 2 rows
    const { item: lone } = inventory.createItem({
      name: "Tube Light 40W",
      unit: "pcs",
      pricePaise: 12_000,
      openingQtyMilli: 0,
    });
    inventory.updateItem({ id: lone.id, active: false });
    families.saveEdit({
      familyId: family.id,
      itemChanges: [
        { variantId: variants[0]!.id, isActive: false },
        { variantId: variants[1]!.id, isActive: false },
      ],
    });
    expect(listRows("byFamily", "inactive")).toMatchObject({ total: 2, itemTotal: 3 });
    expect(listRows("flat", "inactive")).toMatchObject({ total: 3, itemTotal: 3 });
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
