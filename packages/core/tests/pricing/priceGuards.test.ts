import { evaluatePriceGuard, mrpCapPerBaseUnit } from "../../src/pricing/priceGuards";

describe("priceGuards (003 T007)", () => {
  it("computes MRP cap per base unit rounded down (₹4,500 per 90 m coil -> ₹50.00/m)", () => {
    expect(mrpCapPerBaseUnit(450_000, 90_000)).toBe(5_000);
    // Floor rounding on non-divisible pack: 1000 paise / 3 units (3000 milli) -> 333 paise
    expect(mrpCapPerBaseUnit(1_000, 3_000)).toBe(333);
  });

  it("classifies above_mrp, below_cost, cost_unknown, and ok accurately", () => {
    expect(
      evaluatePriceGuard({ unitPricePaise: 46_000, mrpCapPaise: 45_000, costPaise: 30_000 }).status,
    ).toBe("above_mrp");

    expect(
      evaluatePriceGuard({ unitPricePaise: 29_000, mrpCapPaise: 45_000, costPaise: 30_000 }).status,
    ).toBe("below_cost");

    expect(
      evaluatePriceGuard({ unitPricePaise: 29_000, mrpCapPaise: 45_000, costPaise: null }).status,
    ).toBe("cost_unknown");

    // No batch -> no MRP cap; above cost -> ok
    expect(
      evaluatePriceGuard({ unitPricePaise: 50_000, mrpCapPaise: null, costPaise: 30_000 }).status,
    ).toBe("ok");
  });
});
