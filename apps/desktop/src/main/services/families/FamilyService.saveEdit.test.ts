import { BillingService } from "../BillingService";
import * as fix from "../../../../tests/helpers/saveEditFixture";

/** Spec 021 T039, T040 (b), T042: families.saveEdit, one transaction (research D4). */
afterEach(() => vi.restoreAllMocks());

describe("FamilyService.saveEdit (spec 021 US4)", () => {
  it("saves price, HSN, deactivation, hsnCode: null, and 3 new 10 L items in one transaction", () => {
    const { testDb, families, familyId, apx1, apx2, apx99 } = fix.apexShop();
    const openingCount = () =>
      testDb.sqlite
        .prepare("select count(*) as count from stock_movement where movement_type = 'opening'")
        .get();
    expect(openingCount()).toEqual({ count: 4 });
    const { variants } = families.saveEdit({
      familyId,
      itemChanges: [
        { variantId: apx1.id, pricePaise: 36_000 },
        { variantId: apx2.id, hsnCode: "320890" },
        { variantId: apx99.id, isActive: false },
      ],
      newItems: [
        fix.tenLitre("APX1", 2_000),
        { ...fix.tenLitre("APX2"), hsnCode: null },
        fix.tenLitre("APX99"),
      ],
    });
    const byId = (id: string) => variants.find((variant) => variant.id === id);
    const apx1Ten = variants.find((variant) => variant.displayName.includes("APX1 10 L"));
    const apx2Ten = variants.find((variant) => variant.displayName.includes("APX2 10 L"));
    expect(variants).toHaveLength(6);
    expect([
      byId(apx1.id)?.sellingPricePaise,
      byId(apx2.id)?.hsnCode,
      byId(apx99.id)?.isActive,
    ]).toEqual([36_000, "320890", false]);
    expect([apx1Ten?.stockMilli, apx1Ten?.hsnCode, apx2Ten?.hsnCode]).toEqual([
      2_000,
      "3209",
      null,
    ]);
    expect(openingCount()).toEqual({ count: 5 });
    expect([
      byId(apx1.id)?.stockMilli,
      byId(apx2.id)?.stockMilli,
      byId(apx99.id)?.stockMilli,
    ]).toEqual([10_000, 10_000, 10_000]);
  });

  it("leaves a bill saved before the edit as it was, line by line (FR-018, SC-005)", () => {
    const { testDb, families, familyId, apx1 } = fix.apexShop();
    new BillingService(testDb.db, testDb.ctx).saveBill({
      clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000021",
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: [{ itemId: apx1.id, quantityMilli: 2_000, ratePaise: 34_500, lineDiscountPaise: 0 }],
    });
    const billRows = () =>
      testDb.sqlite
        .prepare("select qty_base_milli, unit_price_paise, amount_paise from bill_line")
        .all();
    const before = billRows();
    families.saveEdit({ familyId, itemChanges: [{ variantId: apx1.id, pricePaise: 36_000 }] });
    expect(billRows()).toEqual(before);
    expect(before).toEqual([
      { qty_base_milli: 2_000, unit_price_paise: 34_500, amount_paise: 69_000 },
    ]);
  });

  it("refreshes search after commit, and marks for rebuild if refresh throws", () => {
    const { search, families, familyId } = fix.apexShop();
    const { variants } = families.saveEdit({
      familyId,
      family: { name: "Apex Ultima" },
      newItems: [fix.tenLitre("APX1")],
    });
    const newItemId = variants.find((variant) => variant.axes.pack_size === "10 L")?.id;
    expect(search.searchVariants("ultima 10 l").map((result) => result.id)).toContain(newItemId);
    expect(search.search("apex ultima")[0]).toMatchObject({ kind: "family", id: familyId });
    vi.spyOn(search, "refreshVariant").mockImplementation(() => {
      throw new Error("fts busy");
    });
    const markForRebuild = vi.spyOn(search, "markForRebuild");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(families.saveEdit({ familyId, family: { name: "Apex Weather" } }).family.name).toBe(
      "Apex Weather",
    );
    expect(markForRebuild).toHaveBeenCalledOnce();
  });

  it("writes nothing for an unchanged edit and saves explicit declaredQtyMilli on paint packs", () => {
    const { testDb, families, familyId, apx1 } = fix.apexShop();
    const before = fix.snapshotOf(testDb);
    const unchanged = families.saveEdit({
      familyId,
      family: { name: "Apex Exterior Emulsion" },
      itemChanges: [{ variantId: apx1.id, pricePaise: 34_500 }],
    });
    expect(unchanged.family.name).toBe("Apex Exterior Emulsion");
    expect(fix.snapshotOf(testDb)).toEqual(before);
    const paint = fix.paintFamily(families, "Tractor Emulsion");
    const newPack = {
      axes: { pack_size: "10 L" },
      pricePaise: 210_000,
      declaredQtyMilli: 10_000,
      declaredUom: "L",
    };
    const edited = families.saveEdit({ familyId: paint.family.id, newItems: [newPack] });
    expect(
      edited.variants.find((variant) => variant.axes.pack_size === "10 L")?.declaredQtyMilli,
    ).toBe(10_000);
  });
});
