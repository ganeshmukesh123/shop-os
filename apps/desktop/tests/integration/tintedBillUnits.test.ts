import { CoreError } from "@shopos/core";
import { BillingService } from "../../src/main/services/BillingService";
import { TintService } from "../../src/main/services/tinting";
import { tintShop } from "../helpers/tintShop";

/**
 * Spec 002 T056, PRD FR-TNT-001/003: a tinted sale deducts the formula's ml from colorants stocked
 * in ml. A formula whose colorant is no longer stocked in ml (its unit changed, or it came in some
 * other way) is refused at the bill, before anything is written: 12.5 ml must never take 12.5 L.
 */
function skyBlueWithBlueInLitres() {
  const shop = tintShop();
  const { formula } = new TintService(shop.testDb.db, shop.testDb.ctx).saveCustomShade({
    shadeName: "Sky Blue",
    customerLabel: "Sharma",
    baseVariantId: shop.pastel4l.id,
    lines: [{ colorantVariantId: shop.blue.id, qtyMilli: 12_500 }],
  });
  shop.testDb.sqlite
    .prepare("update item_variant set base_uom = 'litre' where id = ?")
    .run(shop.blue.id);
  return { ...shop, formula };
}

function codeOf(action: () => unknown): string | undefined {
  try {
    action();
  } catch (caughtError) {
    if (caughtError instanceof CoreError) return caughtError.code;
    throw caughtError;
  }
  return undefined;
}

describe("a tinted sale and the colorant's unit (spec 002 T056, FR-TNT-001)", () => {
  it("refuses a colorant stocked in litres with COLORANT_NOT_ML and writes nothing", () => {
    const { testDb, pastel4l, formula } = skyBlueWithBlueInLitres();
    const billing = new BillingService(testDb.db, testDb.ctx);

    const code = codeOf(() =>
      billing.saveBill({
        clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000125",
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: pastel4l.id,
            quantityMilli: 1_000,
            ratePaise: 145_000,
            lineDiscountPaise: 0,
            tint: { formulaId: formula.id },
          },
        ],
      }),
    );

    expect(code).toBe("COLORANT_NOT_ML");
    expect(
      testDb.sqlite.prepare("select count(*) as bills from bill").get() as { bills: number },
    ).toEqual({ bills: 0 });
  });
});

describe("a tinted sale with a colorant whose purchase price is not known (PRD FR-TNT-004)", () => {
  it("saves the sale and marks the line's cost unknown, not ₹0 for that colorant", () => {
    const shop = tintShop();
    const { formula } = new TintService(shop.testDb.db, shop.testDb.ctx).saveCustomShade({
      shadeName: "Sky Blue",
      customerLabel: "Sharma",
      baseVariantId: shop.pastel4l.id,
      lines: [{ colorantVariantId: shop.blue.id, qtyMilli: 12_500 }],
    });
    shop.testDb.sqlite
      .prepare("update item_variant set purchase_price_paise = null where id = ?")
      .run(shop.blue.id);

    const { bill } = new BillingService(shop.testDb.db, shop.testDb.ctx).saveBill({
      clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000126",
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: [
        {
          itemId: shop.pastel4l.id,
          quantityMilli: 1_000,
          ratePaise: 145_000,
          lineDiscountPaise: 0,
          tint: { formulaId: formula.id },
        },
      ],
    });

    expect(
      shop.testDb.sqlite.prepare("select cost_paise from bill_line where bill_id = ?").get(bill.id),
    ).toEqual({ cost_paise: null });
  });
});
