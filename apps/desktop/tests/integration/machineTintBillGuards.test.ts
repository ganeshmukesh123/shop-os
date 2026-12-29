import { CoreError, TINTING_SYSTEM_KEY } from "@shopos/core";
import { BillingService } from "../../src/main/services/BillingService";
import { CatalogueService } from "../../src/main/services/catalogue";
import { FamilyService } from "../../src/main/services/families";
import { TintService } from "../../src/main/services/tinting";
import { createTestDb } from "../helpers/testDb";

const errorCodeOf = (action: () => unknown): string | undefined => {
  try {
    action();
  } catch (caughtError) {
    if (caughtError instanceof CoreError) return caughtError.code;
    throw caughtError;
  }
  return undefined;
};

/**
 * Spec 020 FR-003, FR-008 guards:
 * machineTint is allowed only on base paint cans or the Tinting system variant, and requires a
 * branded library shade (custom formulas stay on the formula path).
 */
function setupGuardShop() {
  const testDb = createTestDb();
  const catalogue = new CatalogueService(testDb.db, testDb.ctx);
  const families = new FamilyService(testDb.db, testDb.ctx);
  const tints = new TintService(testDb.db, testDb.ctx);
  const billing = new BillingService(testDb.db, testDb.ctx);

  const asianPaints = catalogue.saveBrand({ name: "Asian Paints" }).brand;
  const baseCan = families.create({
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
  }).variants[0]!;
  const magnolia = tints.addShade({
    brandId: asianPaints.id,
    code: "7241",
    name: "Magnolia Mist",
  }).shade;

  const stockOf = (variantId: string) =>
    (
      testDb.sqlite
        .prepare("select stock_milli as stockMilli from item_variant where id = ?")
        .get(variantId) as { stockMilli: number }
    ).stockMilli;

  const countRows = (tableName: "bill" | "bill_line") =>
    (testDb.sqlite.prepare(`select count(*) as total from ${tableName}`).get() as { total: number })
      .total;

  const saleMovementCount = () =>
    (
      testDb.sqlite
        .prepare("select count(*) as total from stock_movement where movement_type = 'sale'")
        .get() as { total: number }
    ).total;

  return { families, billing, tints, baseCan, magnolia, stockOf, countRows, saleMovementCount };
}

describe("machine-tint item and shade guards (spec 020 FR-003, FR-008)", () => {
  it("rejects machineTint on an ordinary PVC pipe with NOT_A_BASE and writes no bill or movement", () => {
    const { families, billing, magnolia, stockOf, countRows, saleMovementCount } = setupGuardShop();
    const pipe = families.create({
      family: { name: "PVC Pipe 1 inch", kind: "general", spec: {}, axisKeys: [] },
      variants: [
        {
          axes: {},
          baseUom: "metre",
          allowDecimal: true,
          sellingPricePaise: 12_000,
          openingQtyMilli: 25_500,
          sealedPackOnly: false,
          isSerialTracked: false,
        },
      ],
    }).variants[0]!;

    expect(
      errorCodeOf(() =>
        billing.saveBill({
          clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000206",
          paymentMode: "cash",
          billDiscountPaise: 0,
          lines: [
            {
              itemId: pipe.id,
              quantityMilli: 1_000,
              ratePaise: 12_000,
              lineDiscountPaise: 0,
              machineTint: { shadeId: magnolia.id },
            },
          ],
        }),
      ),
    ).toBe("NOT_A_BASE");

    expect(countRows("bill")).toBe(0);
    expect(countRows("bill_line")).toBe(0);
    expect(saleMovementCount()).toBe(0);
    expect(stockOf(pipe.id)).toBe(25_500);
  });

  it("rejects a brandless custom shade for machineTint while keeping formula billing working", () => {
    const { families, billing, tints, baseCan, stockOf, countRows, saleMovementCount } =
      setupGuardShop();
    const blue = families.create({
      family: { name: "Blue Stainer", kind: "colorant", spec: {}, axisKeys: [] },
      variants: [
        {
          axes: {},
          baseUom: "ml",
          allowDecimal: true,
          sellingPricePaise: 300,
          openingQtyMilli: 500_000,
          petroleumClass: "NA",
          declaredQtyMilli: 1_000_000,
          declaredUom: "ml",
          sealedPackOnly: false,
          isSerialTracked: false,
        },
      ],
    }).variants[0]!;
    const custom = tints.saveCustomShade({
      shadeName: "Sharma Hallway Cream",
      customerLabel: "Sharma",
      baseVariantId: baseCan.id,
      lines: [{ colorantVariantId: blue.id, qtyMilli: 10_000 }],
    });

    for (const targetItemId of [baseCan.id, TINTING_SYSTEM_KEY]) {
      expect(
        errorCodeOf(() =>
          billing.saveBill({
            clientBillId: `0193b5a2-7c1e-7d3a-8f00-00000000020${targetItemId === baseCan.id ? "7" : "8"}`,
            paymentMode: "cash",
            billDiscountPaise: 0,
            lines: [
              {
                itemId: targetItemId,
                quantityMilli: 1_000,
                ratePaise: 145_000,
                lineDiscountPaise: 0,
                machineTint: { shadeId: custom.shade.id },
              },
            ],
          }),
        ),
      ).toBe("INVALID_FIELD");
    }

    expect(countRows("bill")).toBe(0);
    expect(countRows("bill_line")).toBe(0);
    expect(saleMovementCount()).toBe(0);
    expect(stockOf(baseCan.id)).toBe(10_000);

    // Custom formulas remain billable through the existing formula path
    const formulaBill = billing.saveBill({
      clientBillId: "0193b5a2-7c1e-7d3a-8f00-000000000209",
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: [
        {
          itemId: baseCan.id,
          quantityMilli: 1_000,
          ratePaise: 120_000,
          lineDiscountPaise: 0,
          tint: { formulaId: custom.formula.id },
        },
      ],
    });
    expect(formulaBill.lines[0]!.tint?.colorants).toHaveLength(1);
  });
});
