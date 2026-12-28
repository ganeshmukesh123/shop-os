import type { NewVariantInput } from "@shopos/core";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import type { ICtx } from "../../db/seed";
import { FamilyService } from "../../services/families";
import { InventoryService } from "../../services/InventoryService";
import { SearchService } from "../../services/search";
import { FamilyRowRepository } from "./FamilyRowRepository";

/** Spec 021 T024: family rows in each tile, mixed units, and one shop's rows only. */
let testDb: ITestDb;

beforeEach(() => {
  testDb = createTestDb();
});

const FIRST_PAGE = { limit: 200, offset: 0 };
const repository = () => new FamilyRowRepository(testDb.db, testDb.ctx);

const pack = (base: string, baseUom = "pcs"): NewVariantInput => ({
  axes: { base_type: base, pack_size: "1 L" },
  baseUom,
  allowDecimal: false,
  sellingPricePaise: 32_000,
  openingQtyMilli: 6_000,
  sealedPackOnly: false,
  isSerialTracked: false,
});

/** Apex Exterior Emulsion in APX1, APX2 and APX99, by default each 6 pcs. */
function addPaintFamily(variants = [pack("APX1"), pack("APX2"), pack("APX99")]) {
  const search = new SearchService(testDb.db, testDb.ctx);
  return new FamilyService(testDb.db, testDb.ctx, search).create({
    family: {
      name: "Apex Exterior Emulsion",
      kind: "general",
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants,
  });
}

const sell = (itemId: string, quantityMilli: number) =>
  new InventoryService(testDb.db, testDb.ctx).adjustStock({
    itemId,
    mode: "add",
    quantityMilli: -quantityMilli,
    note: "sold",
  });

const deactivate = (itemId: string) =>
  new InventoryService(testDb.db, testDb.ctx).updateItem({ id: itemId, active: false });

describe("FamilyRowRepository tiles (spec 021 T024)", () => {
  it("groups the Needs correction tile by family: 2 of Apex's items below zero, one row", () => {
    const { variants } = addPaintFamily();
    sell(variants[0]!.id, 8_000);
    sell(variants[1]!.id, 9_000);

    const page = repository().listFamilyRows({ tile: "needsCorrection", ...FIRST_PAGE });

    expect(page.rows).toMatchObject([
      { kind: "family", itemCount: 2, needsCorrectionCount: 2, stockMilli: -5_000 },
    ]);
    expect(page.total).toBe(1);
  });

  it("groups the Inactive tile by family: 2 inactive items, one row", () => {
    const { variants } = addPaintFamily();
    deactivate(variants[0]!.id);
    deactivate(variants[1]!.id);

    const page = repository().listFamilyRows({ tile: "inactive", ...FIRST_PAGE });

    expect(page.rows).toMatchObject([{ kind: "family", itemCount: 2 }]);
  });

  it("gives no stock total for a family in mixed units (research D9)", () => {
    addPaintFamily([pack("APX1", "pcs"), pack("APX2", "litre")]);

    const familyRow = repository().listFamilyRows({ tile: "allActive", ...FIRST_PAGE }).rows[0];

    expect(familyRow).toMatchObject({ kind: "family", stockMilli: null, unit: null });
  });

  it("counts family rows only in the Families total", () => {
    new InventoryService(testDb.db, testDb.ctx).createItem({
      name: "Anchor switch 6A",
      unit: "pcs",
      pricePaise: 3_500,
      openingQtyMilli: 5_000,
    });
    addPaintFamily();

    const page = repository().listFamilyRows({ tile: "families", limit: 1, offset: 0 });

    expect(page.total).toBe(1);
  });

  it("lists only its own shop's families: another shop sees none of Apex", () => {
    addPaintFamily();
    const otherShop: ICtx = { ...testDb.ctx, businessId: "business-other", shopId: "shop-other" };

    const page = new FamilyRowRepository(testDb.db, otherShop).listFamilyRows({
      tile: "allActive",
      ...FIRST_PAGE,
    });

    expect(page).toEqual({ rows: [], total: 0, itemTotal: 0 });
  });
});
