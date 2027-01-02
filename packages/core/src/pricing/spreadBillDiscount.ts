import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

/**
 * Spreads a bill-level discount across lines in proportion to each line's amount (spec 003 D3).
 * Uses integer arithmetic only; the last non-zero line absorbs the rounding remainder so shares
 * sum to exactly `billDiscountPaise`.
 */
export function spreadBillDiscount(
  lineAmountsPaise: readonly Paise[],
  billDiscountPaise: Paise,
): Paise[] {
  assertPaise(billDiscountPaise, "bill discount");
  if (billDiscountPaise < 0) {
    throw new CoreError("INVALID_DISCOUNT", "Bill discount cannot be negative.");
  }
  if (lineAmountsPaise.length === 0) return [];

  const totalAmount = lineAmountsPaise.reduce((sum, amount) => {
    assertPaise(amount, "line amount");
    if (amount < 0) throw new CoreError("INVALID_AMOUNT", "Line amount cannot be negative.");
    return assertPaise(sum + amount);
  }, 0);

  if (billDiscountPaise === 0 || totalAmount === 0) {
    return lineAmountsPaise.map(() => 0);
  }
  if (billDiscountPaise > totalAmount) {
    throw new CoreError("INVALID_DISCOUNT", "Bill discount cannot exceed the lines total.");
  }

  let lastPositiveIndex = -1;
  for (let idx = 0; idx < lineAmountsPaise.length; idx += 1) {
    if (lineAmountsPaise[idx]! > 0) lastPositiveIndex = idx;
  }

  const shares: Paise[] = new Array<Paise>(lineAmountsPaise.length).fill(0);
  let distributed = 0;

  for (let idx = 0; idx < lineAmountsPaise.length; idx += 1) {
    if (idx !== lastPositiveIndex) {
      const amount = lineAmountsPaise[idx]!;
      const share = Math.floor((billDiscountPaise * amount) / totalAmount);
      shares[idx] = share;
      distributed += share;
    }
  }

  if (lastPositiveIndex >= 0) {
    shares[lastPositiveIndex] = assertPaise(billDiscountPaise - distributed);
  }

  return shares;
}
