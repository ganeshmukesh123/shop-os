import { assertPaise, type Paise } from "../money";

export interface IEffectiveDiscountResult {
  grossPaise: Paise;
  totalDiscountPaise: Paise;
  effectiveBp: number;
  exceedsLimit: boolean;
}

/**
 * Computes effective discount (line discounts + bill discount) as basis points of gross total
 * and compares against the user's basis-point limit (spec 003 D3).
 * Uses exact cross-multiplication (`totalDiscount * 10000 > gross * limitBp`) so boundary cases
 * like ₹30 off ₹1,000 (300 bp) vs ₹31 off ₹1,000 (310 bp) have zero rounding ambiguity.
 */
export function evaluateEffectiveDiscount(input: {
  grossPaise: Paise;
  lineDiscountsPaise: readonly Paise[];
  billDiscountPaise: Paise;
  limitBp: number;
}): IEffectiveDiscountResult {
  const grossPaise = assertPaise(input.grossPaise, "gross total");
  const lineDiscountSum = input.lineDiscountsPaise.reduce(
    (sum, discount) => assertPaise(sum + assertPaise(discount, "line discount")),
    0,
  );
  const billDiscountPaise = assertPaise(input.billDiscountPaise, "bill discount");
  const totalDiscountPaise = assertPaise(lineDiscountSum + billDiscountPaise);

  if (grossPaise <= 0 || totalDiscountPaise <= 0) {
    return {
      grossPaise,
      totalDiscountPaise,
      effectiveBp: 0,
      exceedsLimit: false,
    };
  }

  // Round half up to integer basis points for display; exact inequality for limit enforcement.
  const effectiveBp = Math.floor(
    (totalDiscountPaise * 10_000 + Math.floor(grossPaise / 2)) / grossPaise,
  );
  const exceedsLimit = totalDiscountPaise * 10_000 > grossPaise * input.limitBp;

  return {
    grossPaise,
    totalDiscountPaise,
    effectiveBp,
    exceedsLimit,
  };
}
