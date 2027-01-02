import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

export interface IRefundForReturnLineInput {
  /** Line's stored `amount_paise` (already net of line discount, before bill-discount share). */
  lineAmountPaise: Paise;
  /** Line's proportional share of the bill discount (`bill_discount_share_paise`). */
  billDiscountSharePaise: Paise;
  /** Original sold quantity in base-unit thousandths. */
  soldQtyMilli: number;
  /** Quantity being returned now in base-unit thousandths. */
  returnQtyMilli: number;
  /** Quantity already returned in earlier returns on this bill line. */
  alreadyReturnedQtyMilli?: number;
  /** Total paise already refunded in earlier returns on this bill line. */
  alreadyRefundedPaise?: Paise;
}

/**
 * Computes the exact refund in integer paise for returning part or all of a bill line (spec 003 D9, T010).
 * - Uses original net amount (`lineAmountPaise - billDiscountSharePaise`), never subtracting line discount twice.
 * - Uses cumulative half-up allocation so multiple partial returns can never exceed the line's net amount.
 */
export function refundForReturnLine(input: IRefundForReturnLineInput): Paise {
  const lineAmount = assertPaise(input.lineAmountPaise, "line amount");
  const billShare = assertPaise(input.billDiscountSharePaise, "bill discount share");
  const alreadyRefunded = assertPaise(input.alreadyRefundedPaise ?? 0, "already refunded");
  const alreadyReturned = input.alreadyReturnedQtyMilli ?? 0;

  if (!Number.isSafeInteger(input.soldQtyMilli) || input.soldQtyMilli <= 0) {
    throw new CoreError("INVALID_QUANTITY", "Sold quantity must be positive.");
  }
  if (!Number.isSafeInteger(input.returnQtyMilli) || input.returnQtyMilli <= 0) {
    throw new CoreError("INVALID_QUANTITY", "Return quantity must be positive.");
  }
  if (!Number.isSafeInteger(alreadyReturned) || alreadyReturned < 0) {
    throw new CoreError("INVALID_QUANTITY", "Already returned quantity cannot be negative.");
  }

  const cumulativeReturned = alreadyReturned + input.returnQtyMilli;
  if (cumulativeReturned > input.soldQtyMilli) {
    throw new CoreError(
      "RETURN_EXCEEDS_SOLD",
      "Return quantity exceeds remaining returnable quantity.",
    );
  }

  const netPaise = Math.max(0, assertPaise(lineAmount - billShare));
  const cumulativeTarget = Math.floor(
    (netPaise * cumulativeReturned + Math.floor(input.soldQtyMilli / 2)) / input.soldQtyMilli,
  );
  const clampedTarget = Math.min(netPaise, cumulativeTarget);
  return assertPaise(Math.max(0, clampedTarget - alreadyRefunded));
}
