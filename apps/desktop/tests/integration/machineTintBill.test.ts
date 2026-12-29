import { TINTING_SYSTEM_KEY } from "@shopos/core";
import { CatalogueService } from "../../src/main/services/catalogue";
import { FamilyService } from "../../src/main/services/families";
import { BillingService } from "../../src/main/services/BillingService";
import { TintService } from "../../src/main/services/tinting";
import { createTestDb } from "../helpers/testDb";

/**
 * Spec 020 T019 & T028 (US1, US2, research D1, D2, D4, D6, D10):
 * machine-tinted paint cans and stockless tint-only billing, cancel, and idempotency.
 */
function setupPaintShop() {
  const testDb = createTestDb();
  const catalogue = new CatalogueService(testDb.db, testDb.ctx);
  const families = new FamilyService(testDb.db, testDb.ctx);
  const tints = new TintService(testDb.db, testDb.ctx);
  const billing = new BillingService(testDb.db, testDb.ctx);

  const asianPaints = catalogue.saveBrand({ name: "Asian Paints" }).brand;
  const berger = catalogue.saveBrand({ name: "Berger" }).brand;
  const baseFamily = families.create({
    family: {
      name: "Apex Ultima",
      kind: "base_paint",
      brandId: asianPaints.id,
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants: [
      {
        axes: { base_type: "Base 1", pack_size: "4 L" },
        baseUom: "pcs",
        allowDecimal: false,
        sellingPricePaise: 120_000,
        openingQtyMilli: 10_000,
        petroleumClass: "NA",
        declaredQtyMilli: 4_000,
        declaredUom: "litre",
        sealedPackOnly: false,
        isSerialTracked: false,
      },
    ],
  });
  const baseCan = baseFamily.variants[0]!;
  const magnolia = tints.addShade({
    brandId: asianPaints.id,
    code: "7241",
    name: "Magnolia Mist",
  }).shade;
  const ivory = tints.addShade({ brandId: berger.id, code: "4P0912", name: "Ivory" }).shade;

  const stockOf = (variantId: string) =>
    (
      testDb.sqlite
        .prepare("select stock_milli as stockMilli from item_variant where id = ?")
        .get(variantId) as { stockMilli: number }
    ).stockMilli;

  const movementsForBill = (billId: string) =>
    testDb.sqlite
      .prepare(
        "select variant_id as variantId, qty_base_milli as qtyMilli from stock_movement where doc_id = ?",
      )
      .all(billId) as { variantId: string; qtyMilli: number }[];

  return { testDb, billing, tints, baseCan, magnolia, ivory, stockOf, movementsForBill };
}

describe("machine-tinted paint can billing (spec 020 US1 T019)", () => {
  it("saves 2 tinted cans at ₹1,450/can, snapshots shade, deducts base stock only, and restores on cancel", () => {
    const { testDb, billing, baseCan, magnolia, stockOf, movementsForBill } = setupPaintShop();
    const clientBillId = "0193b5a2-7c1e-7d3a-8f00-000000000201";

    const saved = billing.saveBill({
      clientBillId,
      paymentMode: "upi",
      billDiscountPaise: 0,
      lines: [
        {
          itemId: baseCan.id,
          quantityMilli: 2_000,
          ratePaise: 145_000,
          lineDiscountPaise: 0,
          machineTint: { shadeId: magnolia.id },
        },
      ],
    });

    expect(saved.bill.grandTotalPaise).toBe(290_000);
    expect(saved.lines[0]).toMatchObject({
      itemId: baseCan.id,
      ratePaise: 145_000,
      amountPaise: 290_000,
      isReturnable: false,
      tintShade: { brand: "Asian Paints", code: "7241", name: "Magnolia Mist" },
    });
    const fetched = billing.getBill(saved.bill.id);
    expect(fetched.lines[0]).toMatchObject({
      isReturnable: false,
      tintShade: { brand: "Asian Paints", code: "7241", name: "Magnolia Mist" },
    });
    expect(stockOf(baseCan.id)).toBe(8_000);
    expect(movementsForBill(saved.bill.id)).toHaveLength(1);

    const rawLine = testDb.sqlite
      .prepare("select cost_paise, is_returnable, tint_formula_id from bill_line where id = ?")
      .get(saved.lines[0]!.id);
    expect(rawLine).toEqual({ cost_paise: null, is_returnable: 0, tint_formula_id: null });

    // Idempotent retry returns the same bill without a second stock deduction
    const retried = billing.saveBill({
      clientBillId,
      paymentMode: "upi",
      billDiscountPaise: 0,
      lines: [
        {
          itemId: baseCan.id,
          quantityMilli: 2_000,
          ratePaise: 145_000,
          lineDiscountPaise: 0,
          machineTint: { shadeId: magnolia.id },
        },
      ],
    });
    expect(retried.bill.id).toBe(saved.bill.id);
    expect(stockOf(baseCan.id)).toBe(8_000);

    // Cancel restores the 2 base cans
    billing.cancelBill({ id: saved.bill.id, reason: "Customer changed mind" });
    expect(stockOf(baseCan.id)).toBe(10_000);
  });

  it("refuses ₹0 machine amount with INVALID_MACHINE_AMOUNT and unknown shade with NOT_FOUND", () => {
    const { billing, baseCan, magnolia } = setupPaintShop();

    expect(() =>
      billing.saveBill({
        clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000202",
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: baseCan.id,
            quantityMilli: 1_000,
            ratePaise: 0,
            lineDiscountPaise: 0,
            machineTint: { shadeId: magnolia.id },
          },
        ],
      }),
    ).toThrow(/greater than/i);

    expect(() =>
      billing.saveBill({
        clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000203",
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: baseCan.id,
            quantityMilli: 1_000,
            ratePaise: 145_000,
            lineDiscountPaise: 0,
            machineTint: { shadeId: "no-such-shade" },
          },
        ],
      }),
    ).toThrow(/shade/i);
  });
});

describe("tint-only billing on customer's own can (spec 020 US2 T028)", () => {
  it("bills Tinting via system key with zero stock movements on save and cancel", () => {
    const { billing, ivory, movementsForBill } = setupPaintShop();

    const saved = billing.saveBill({
      clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000204",
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: [
        {
          itemId: TINTING_SYSTEM_KEY,
          quantityMilli: 1_000,
          ratePaise: 18_000,
          lineDiscountPaise: 0,
          machineTint: { shadeId: ivory.id },
        },
      ],
    });

    expect(saved.bill.grandTotalPaise).toBe(18_000);
    expect(saved.negativeStockItems).toEqual([]);
    expect(saved.lines[0]).toMatchObject({
      itemNameSnapshot: "Tinting",
      unitSnapshot: "pcs",
      ratePaise: 18_000,
      isReturnable: false,
      tintShade: { brand: "Berger", code: "4P0912", name: "Ivory" },
    });
    expect(billing.getBill(saved.bill.id).lines[0]).toMatchObject({
      isReturnable: false,
      tintShade: { brand: "Berger", code: "4P0912", name: "Ivory" },
    });
    expect(movementsForBill(saved.bill.id)).toEqual([]);

    billing.cancelBill({ id: saved.bill.id, reason: "Entered twice" });
    expect(movementsForBill(saved.bill.id)).toEqual([]);
  });

  it("refuses a Tinting system-key line without machineTint (MACHINE_TINT_REQUIRED)", () => {
    const { billing } = setupPaintShop();

    expect(() =>
      billing.saveBill({
        clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000205",
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: TINTING_SYSTEM_KEY,
            quantityMilli: 1_000,
            ratePaise: 18_000,
            lineDiscountPaise: 0,
          },
        ],
      }),
    ).toThrow(/shade/i);
  });
});
