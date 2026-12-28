import { insertCatalogueRow } from "../../../../tests/helpers/catalogueRows";
import { tintShop } from "../../../../tests/helpers/tintShop";
import { MergeService } from "../merge";
import { TintService } from "../tinting";
import { BillingService } from "./BillingService";

/**
 * Issue 269 (spec 002 FR-015): a brand shade price saved against a base can still applies after that
 * can is merged. Example: Pastel 4 L sells at ₹1,450 plus a ₹60 tint charge, ₹1,510 in all; Sky
 * Blue's own price on a duplicate "Old Royale" can is ₹1,550.
 */
function shadeShop() {
  const shop = tintShop();
  const { db, ctx, sqlite } = shop.testDb;
  const tints = new TintService(db, ctx);
  tints.saveCharges({
    rules: [{ declaredQtyMilli: 4_000, declaredUom: "litre", chargePaise: 6_000 }],
  });
  const { shade, formula } = tints.saveCustomShade({
    shadeName: "Sky Blue",
    customerLabel: "Sharma",
    baseVariantId: shop.pastel4l.id,
    lines: [{ colorantVariantId: shop.blue.id, qtyMilli: 12_500 }],
  });
  const duplicateCan = (familyName: string) =>
    shop.families.create({
      family: { name: familyName, kind: "base_paint", spec: {}, axisKeys: ["pack_size"] },
      variants: [
        {
          axes: { pack_size: "4 L" },
          baseUom: "pcs",
          allowDecimal: false,
          sellingPricePaise: 145_000,
          openingQtyMilli: 0,
          declaredQtyMilli: 4_000,
          declaredUom: "litre",
          petroleumClass: "B",
          sealedPackOnly: true,
          isSerialTracked: false,
        },
      ],
    }).variants[0]!;
  const savePrice = (baseVariantId: string, pricePaise: number, savedAt = 1) =>
    insertCatalogueRow(sqlite, "tint_shade_price", {
      shade_id: shade.id,
      base_variant_id: baseVariantId,
      price_paise: pricePaise,
      updated_at: savedAt,
    });
  const billing = new BillingService(db, ctx);
  const merges = new MergeService(db, ctx);
  const mergeIntoPastel = (mergedId: string) =>
    merges.merge({ survivorId: shop.pastel4l.id, mergedId, reason: "Entered twice" }).mergeLog;
  const resolvePastel = () => {
    const resolved = tints.resolve({
      productFamilyId: shop.royale.id,
      shadeId: shade.id,
      packVariantId: shop.pastel4l.id,
    });
    return { unitPricePaise: resolved.unitPricePaise, chargePaise: resolved.chargePaise };
  };
  return {
    ...shop,
    formula,
    billing,
    duplicateCan,
    savePrice,
    merges,
    mergeIntoPastel,
    resolvePastel,
  };
}

describe("a shade price after its base can is merged (issue 269)", () => {
  it("uses the price saved on a can that was merged into the billed can with zero tint charge", () => {
    const { duplicateCan, savePrice, mergeIntoPastel, resolvePastel } = shadeShop();
    const oldCan = duplicateCan("Old Royale");
    savePrice(oldCan.id, 155_000);

    mergeIntoPastel(oldCan.id);

    expect(resolvePastel()).toEqual({ unitPricePaise: 155_000, chargePaise: 0 });
  });

  it("follows a chained merge (A -> B -> survivor) to find the shade price", () => {
    const { duplicateCan, savePrice, merges, mergeIntoPastel, resolvePastel } = shadeShop();
    const oldestCan = duplicateCan("Old Royale A");
    const middleCan = duplicateCan("Old Royale B");
    savePrice(oldestCan.id, 155_000);

    merges.merge({ survivorId: middleCan.id, mergedId: oldestCan.id, reason: "Duplicate A" });
    mergeIntoPastel(middleCan.id);

    expect(resolvePastel()).toEqual({ unitPricePaise: 155_000, chargePaise: 0 });
  });

  it("prefers the billed can's own price over a merged one", () => {
    const { pastel4l, duplicateCan, savePrice, mergeIntoPastel, resolvePastel } = shadeShop();
    const oldCan = duplicateCan("Old Royale");
    savePrice(pastel4l.id, 160_000, 1);
    savePrice(oldCan.id, 155_000, 2);

    mergeIntoPastel(oldCan.id);

    expect(resolvePastel()).toEqual({ unitPricePaise: 160_000, chargePaise: 0 });
  });

  it("takes the most recently saved price when two merged cans each have one", () => {
    const { duplicateCan, savePrice, mergeIntoPastel, resolvePastel } = shadeShop();
    const olderCan = duplicateCan("Old Royale");
    const newerCan = duplicateCan("Royale shelf 2");
    savePrice(newerCan.id, 157_000, 2);
    savePrice(olderCan.id, 155_000, 1);

    mergeIntoPastel(olderCan.id);
    mergeIntoPastel(newerCan.id);

    expect(resolvePastel()).toEqual({ unitPricePaise: 157_000, chargePaise: 0 });
  });

  it("ignores shade prices on unmerged cans and on cans merged into a different survivor", () => {
    const { white1l, duplicateCan, savePrice, merges, resolvePastel } = shadeShop();
    const otherOldCan = duplicateCan("Old White 1 L");
    savePrice(white1l.id, 50_000, 2);
    savePrice(otherOldCan.id, 52_000, 3);
    merges.merge({ survivorId: white1l.id, mergedId: otherOldCan.id, reason: "Duplicate 1 L" });

    expect(resolvePastel()).toEqual({ unitPricePaise: 151_000, chargePaise: 6_000 });
  });

  it("goes back to the base price plus the tint charge once the merge is reversed", () => {
    const { duplicateCan, savePrice, merges, mergeIntoPastel, resolvePastel } = shadeShop();
    const oldCan = duplicateCan("Old Royale");
    savePrice(oldCan.id, 155_000);
    const mergeLog = mergeIntoPastel(oldCan.id);

    merges.reverse({ mergeLogId: mergeLog.id, reason: "Different cans" });

    expect(resolvePastel()).toEqual({ unitPricePaise: 151_000, chargePaise: 6_000 });
  });

  it("persists the merged can's shade price with zero tint charge when saving a bill", () => {
    const { testDb, pastel4l, formula, billing, duplicateCan, savePrice, mergeIntoPastel } =
      shadeShop();
    const oldCan = duplicateCan("Old Royale");
    savePrice(oldCan.id, 155_000);
    mergeIntoPastel(oldCan.id);

    const { bill, lines } = billing.saveBill({
      clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000294",
      paymentMode: "cash",
      billDiscountPaise: 0,
      customerName: "Sharma",
      lines: [
        {
          itemId: pastel4l.id,
          quantityMilli: 1_000,
          ratePaise: 145_000,
          lineDiscountPaise: 0,
          tint: { formulaId: formula.id },
        },
      ],
    });

    expect(lines[0]).toMatchObject({ ratePaise: 155_000, amountPaise: 155_000 });
    expect(bill.grandTotalPaise).toBe(155_000);
    expect(
      testDb.sqlite
        .prepare("select unit_price_paise, tint_charge_paise from bill_line where id = ?")
        .get(lines[0]!.id),
    ).toEqual({ unit_price_paise: 155_000, tint_charge_paise: 0 });
  });
});
