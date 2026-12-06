import { insertCatalogueRow } from "../../../../tests/helpers/catalogueRows";
import { tintShop } from "../../../../tests/helpers/tintShop";
import { MergeService } from "../merge";
import { TintService } from "../tinting";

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
  const { shade } = tints.saveCustomShade({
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
  const merges = new MergeService(db, ctx);
  const mergeIntoPastel = (mergedId: string) =>
    merges.merge({ survivorId: shop.pastel4l.id, mergedId, reason: "Entered twice" }).mergeLog;
  const priceOnPastel = () =>
    tints.resolve({
      productFamilyId: shop.royale.id,
      shadeId: shade.id,
      packVariantId: shop.pastel4l.id,
    }).unitPricePaise;
  return { ...shop, duplicateCan, savePrice, merges, mergeIntoPastel, priceOnPastel };
}

describe("a shade price after its base can is merged (issue 269)", () => {
  it("uses the price saved on a can that was merged into the billed can", () => {
    const { duplicateCan, savePrice, mergeIntoPastel, priceOnPastel } = shadeShop();
    const oldCan = duplicateCan("Old Royale");
    savePrice(oldCan.id, 155_000);

    mergeIntoPastel(oldCan.id);

    expect(priceOnPastel()).toBe(155_000);
  });

  it("prefers the billed can's own price over a merged one", () => {
    const { pastel4l, duplicateCan, savePrice, mergeIntoPastel, priceOnPastel } = shadeShop();
    const oldCan = duplicateCan("Old Royale");
    savePrice(pastel4l.id, 160_000, 1);
    savePrice(oldCan.id, 155_000, 2);

    mergeIntoPastel(oldCan.id);

    expect(priceOnPastel()).toBe(160_000);
  });

  it("takes the most recently saved price when two merged cans each have one", () => {
    const { duplicateCan, savePrice, mergeIntoPastel, priceOnPastel } = shadeShop();
    const olderCan = duplicateCan("Old Royale");
    const newerCan = duplicateCan("Royale shelf 2");
    savePrice(newerCan.id, 157_000, 2);
    savePrice(olderCan.id, 155_000, 1);

    mergeIntoPastel(olderCan.id);
    mergeIntoPastel(newerCan.id);

    expect(priceOnPastel()).toBe(157_000);
  });

  it("goes back to the base price plus the tint charge once the merge is reversed", () => {
    const { duplicateCan, savePrice, merges, mergeIntoPastel, priceOnPastel } = shadeShop();
    const oldCan = duplicateCan("Old Royale");
    savePrice(oldCan.id, 155_000);
    const mergeLog = mergeIntoPastel(oldCan.id);

    merges.reverse({ mergeLogId: mergeLog.id, reason: "Different cans" });

    expect(priceOnPastel()).toBe(151_000);
  });
});
