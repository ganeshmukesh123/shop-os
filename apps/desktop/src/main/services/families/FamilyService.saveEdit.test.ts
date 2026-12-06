import { BillingService } from "../BillingService";
import { apexShop, snapshotOf, tenLitre } from "./saveEditFixture";

/** Spec 021 T039, T040 (b), T042: families.saveEdit, one transaction (research D4). */
describe("FamilyService.saveEdit (spec 021 US4)", () => {
  it("saves the design's edit at once: a price, a deactivation and 3 new 10 L items", () => {
    const { testDb, families, familyId, apx1, apx2, apx99 } = apexShop();
    const openingCount = () =>
      testDb.sqlite
        .prepare(
          "select count(*) as movementCount from stock_movement where movement_type = 'opening'",
        )
        .get();
    const stockOf = (variantId: string) =>
      testDb.sqlite.prepare("select stock_milli from item_variant where id = ?").get(variantId);
    expect(openingCount()).toEqual({ movementCount: 4 });

    const { variants } = families.saveEdit({
      familyId,
      itemChanges: [
        { variantId: apx1.id, pricePaise: 36_000 },
        { variantId: apx99.id, isActive: false },
      ],
      newValues: { pack_size: ["10 L"] },
      newItems: [tenLitre("APX1", 2_000), tenLitre("APX2"), tenLitre("APX99")],
    });

    const apx1TenLitre = variants.find((variant) => variant.displayName.includes("APX1 10 L"));
    expect(variants).toHaveLength(6);
    expect(variants.find((variant) => variant.id === apx1.id)?.sellingPricePaise).toBe(36_000);
    expect(variants.find((variant) => variant.id === apx99.id)?.isActive).toBe(false);
    expect(apx1TenLitre?.stockMilli).toBe(2_000);
    expect(openingCount()).toEqual({ movementCount: 5 });
    expect([stockOf(apx1.id), stockOf(apx2.id), stockOf(apx99.id)]).toEqual([
      { stock_milli: 10_000 },
      { stock_milli: 10_000 },
      { stock_milli: 10_000 },
    ]);
  });

  it("leaves a bill saved before the edit as it was, line by line (FR-018, SC-005)", () => {
    const { testDb, families, familyId, apx1 } = apexShop();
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

  it("finds the new item and the renamed family in search after the commit", () => {
    const { search, families, familyId } = apexShop();

    const { variants } = families.saveEdit({
      familyId,
      family: { name: "Apex Ultima" },
      newValues: { pack_size: ["10 L"] },
      newItems: [tenLitre("APX1")],
    });

    const newItemId = variants.find((variant) => variant.axes.pack_size === "10 L")?.id;
    expect(search.searchVariants("ultima 10 l").map((result) => result.id)).toContain(newItemId);
    expect(search.search("apex ultima")[0]).toMatchObject({ kind: "family", id: familyId });
  });

  it("writes nothing for an edit that changes nothing, and returns the family", () => {
    const { testDb, families, familyId, apx1 } = apexShop();
    const before = snapshotOf(testDb);

    const saved = families.saveEdit({
      familyId,
      family: { name: "Apex Exterior Emulsion" },
      itemChanges: [{ variantId: apx1.id, pricePaise: 34_500 }],
    });

    expect(saved.family.name).toBe("Apex Exterior Emulsion");
    expect(saved.variants).toHaveLength(3);
    expect(snapshotOf(testDb)).toEqual(before);
  });
});
