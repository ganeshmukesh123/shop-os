import { evaluateEffectiveDiscount } from "../../src/pricing/discountLimit";

describe("evaluateEffectiveDiscount (003 T006)", () => {
  it("allows ₹30 off ₹1,000 at 3% (300 bp) and refuses ₹31", () => {
    const allowed = evaluateEffectiveDiscount({
      grossPaise: 100_000,
      lineDiscountsPaise: [0],
      billDiscountPaise: 3_000,
      limitBp: 300,
    });
    expect(allowed.effectiveBp).toBe(300);
    expect(allowed.exceedsLimit).toBe(false);

    const refused = evaluateEffectiveDiscount({
      grossPaise: 100_000,
      lineDiscountsPaise: [0],
      billDiscountPaise: 3_100,
      limitBp: 300,
    });
    expect(refused.effectiveBp).toBe(310);
    expect(refused.exceedsLimit).toBe(true);
  });

  it("prevents bypassing the limit by splitting line and bill discounts across lines", () => {
    const split = evaluateEffectiveDiscount({
      grossPaise: 100_000,
      lineDiscountsPaise: [1_500, 1_000],
      billDiscountPaise: 600,
      limitBp: 300,
    });
    expect(split.totalDiscountPaise).toBe(3_100);
    expect(split.exceedsLimit).toBe(true);
  });
});
