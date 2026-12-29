import { TINTING_SYSTEM_KEY } from "@shopos/core";
import { TintRepository } from "../../src/main/repositories/TintRepository";
import { buildHandlersFixture } from "../helpers/handlersFixture";

/**
 * Spec 020 T031, T033, T035, T037 (US3, US4):
 * tint.shades.add, tint.machine.lastPrice, and updated tint.shades.search through IPC handlers.
 */
async function setupFixture() {
  const fixture = buildHandlersFixture();
  const { handlers } = fixture;
  const asianRes = await handlers["catalogue.brands.save"]({ name: "Asian Paints" });
  const bergerRes = await handlers["catalogue.brands.save"]({ name: "Berger" });
  if (!asianRes.ok || !bergerRes.ok) throw new Error("Brand setup failed");

  const familyRes = await handlers["families.create"]({
    family: {
      name: "Apex Ultima",
      kind: "base_paint",
      brandId: asianRes.data.brand.id,
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants: [
      {
        axes: { base_type: "Base 1", pack_size: "4 L" },
        baseUom: "pcs",
        allowDecimal: false,
        sellingPricePaise: 120_000,
        openingQtyMilli: 5_000,
        petroleumClass: "NA",
        declaredQtyMilli: 4_000,
        declaredUom: "litre",
        sealedPackOnly: false,
        isSerialTracked: false,
      },
    ],
  });
  if (!familyRes.ok) throw new Error("Family setup failed");

  return {
    fixture,
    handlers,
    asianId: asianRes.data.brand.id,
    bergerId: bergerRes.data.brand.id,
    baseCanId: familyRes.data.variants[0]!.id,
  };
}

describe("tint.shades.add (spec 020 US3 T031/T033)", () => {
  it("normalises code, defaults blank name to code, and rejects same-brand duplicates with SHADE_EXISTS", async () => {
    const { handlers, asianId, bergerId } = await setupFixture();

    const added = await handlers["tint.shades.add"]({ brandId: asianId, code: "  ap   7241 " });
    expect(added).toEqual({
      ok: true,
      data: {
        shade: {
          id: expect.any(String),
          brandId: asianId,
          brandName: "Asian Paints",
          code: "AP 7241",
          name: "AP 7241",
        },
      },
    });
    if (!added.ok) throw new Error("Expected ok");

    // Duplicate under same brand returns SHADE_EXISTS with existing shade in details
    const duplicate = await handlers["tint.shades.add"]({
      brandId: asianId,
      code: "ap 7241",
      name: "Different Name",
    });
    expect(duplicate).toMatchObject({
      ok: false,
      code: "SHADE_EXISTS",
      details: { shade: added.data.shade },
    });

    // Same code under another brand succeeds
    const otherBrand = await handlers["tint.shades.add"]({
      brandId: bergerId,
      code: "ap 7241",
      name: "Soft Cream",
    });
    expect(otherBrand).toMatchObject({
      ok: true,
      data: {
        shade: { brandId: bergerId, brandName: "Berger", code: "AP 7241", name: "Soft Cream" },
      },
    });
  });

  it("returns NOT_FOUND for unknown brand and INVALID_SHADE_CODE for blank code", async () => {
    const { handlers, asianId } = await setupFixture();

    expect(
      await handlers["tint.shades.add"]({ brandId: "no-such-brand", code: "7241" }),
    ).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(await handlers["tint.shades.add"]({ brandId: asianId, code: "   " })).toMatchObject({
      ok: false,
      code: "INVALID_SHADE_CODE",
    });
  });

  it("matches existing unnormalized library rows and returns SHADE_EXISTS with the original shade ID", async () => {
    const { fixture, handlers, asianId } = await setupFixture();
    const tints = new TintRepository(fixture.testDb.db, fixture.testDb.ctx);
    const existingLower = tints.insertShade({
      shadeCode: "ab12",
      shadeName: "Aqua Mist",
      brandId: asianId,
      shadeCard: null,
      source: "library",
      customerLabel: null,
      siteLabel: null,
    });
    const existingSpaced = tints.insertShade({
      shadeCode: "  cd   34 ",
      shadeName: "Cedar",
      brandId: asianId,
      shadeCard: null,
      source: "library",
      customerLabel: null,
      siteLabel: null,
    });

    const duplicateUpper = await handlers["tint.shades.add"]({
      brandId: asianId,
      code: "AB12",
      name: "New Name",
    });
    expect(duplicateUpper).toMatchObject({
      ok: false,
      code: "SHADE_EXISTS",
      details: {
        shade: expect.objectContaining({ id: existingLower.id, brandId: asianId }),
      },
    });

    const duplicateSpaced = await handlers["tint.shades.add"]({
      brandId: asianId,
      code: "CD 34",
    });
    expect(duplicateSpaced).toMatchObject({
      ok: false,
      code: "SHADE_EXISTS",
      details: {
        shade: expect.objectContaining({ id: existingSpaced.id, brandId: asianId }),
      },
    });

    const shadeCount = fixture.testDb.sqlite
      .prepare("select count(*) as total from tint_shade where brand_id = ?")
      .get(asianId);
    expect(shadeCount).toEqual({ total: 2 });
  });
});

describe("tint.machine.lastPrice & tint.shades.search (spec 020 US4 T035/T037)", () => {
  it("returns latest non-cancelled machine price per pair, ignores cancelled bills, and never writes tint_shade_price", async () => {
    const { fixture, handlers, asianId, baseCanId } = await setupFixture();
    const added = await handlers["tint.shades.add"]({
      brandId: asianId,
      code: "7241",
      name: "Magnolia Mist",
    });
    if (!added.ok) throw new Error("Expected ok");
    const shadeId = added.data.shade.id;

    // Nothing billed yet -> null
    expect(await handlers["tint.machine.lastPrice"]({ shadeId, baseVariantId: baseCanId })).toEqual(
      { ok: true, data: null },
    );

    // Bill 1 at ₹1,450
    const firstBill = await handlers["bills.save"]({
      clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000301",
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: [
        {
          itemId: baseCanId,
          quantityMilli: 1_000,
          ratePaise: 145_000,
          lineDiscountPaise: 0,
          machineTint: { shadeId },
        },
      ],
    });
    expect(firstBill.ok).toBe(true);
    if (!firstBill.ok) throw new Error("Expected ok");
    const fetchedBill = await handlers["bills.get"]({ id: firstBill.data.bill.id });
    expect(fetchedBill).toMatchObject({
      ok: true,
      data: {
        lines: [
          expect.objectContaining({
            isReturnable: false,
            tintShade: { brand: "Asian Paints", code: "7241", name: "Magnolia Mist" },
          }),
        ],
      },
    });

    // Bill 2 at ₹1,500, then cancelled -> must be ignored
    const secondBill = await handlers["bills.save"]({
      clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000302",
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: [
        {
          itemId: baseCanId,
          quantityMilli: 1_000,
          ratePaise: 150_000,
          lineDiscountPaise: 0,
          machineTint: { shadeId },
        },
      ],
    });
    if (!secondBill.ok) throw new Error("Expected ok");
    await handlers["bills.cancel"]({ id: secondBill.data.bill.id, reason: "Wrong price" });

    const lastPrice = await handlers["tint.machine.lastPrice"]({
      shadeId,
      baseVariantId: baseCanId,
    });
    expect(lastPrice).toEqual({
      ok: true,
      data: { amountPaise: 145_000, billDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) },
    });

    // Tint-only price lookup works via TINTING_SYSTEM_KEY independently of base can
    expect(
      await handlers["tint.machine.lastPrice"]({ shadeId, baseVariantId: TINTING_SYSTEM_KEY }),
    ).toEqual({ ok: true, data: null });

    // tint_shade_price remains completely untouched (research D8)
    expect(
      fixture.testDb.sqlite.prepare("select count(*) as total from tint_shade_price").get(),
    ).toEqual({ total: 0 });

    // tint.shades.search includes formula-less shade with brandName, lastAmountPaise, and hasFormula: false
    const searchRes = await handlers["tint.shades.search"]({ query: "7241", brandId: asianId });
    expect(searchRes).toMatchObject({
      ok: true,
      data: {
        shades: [
          expect.objectContaining({
            id: shadeId,
            shadeCode: "7241",
            shadeName: "Magnolia Mist",
            brandName: "Asian Paints",
            lastAmountPaise: 145_000,
            hasFormula: false,
          }),
        ],
      },
    });
  });
});
