import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

/**
 * Formats integer paise to exact two-decimal rupee string using pure integer math (no floats).
 * Example: 5 -> "0.05", 100000 -> "1000.00", 100000000 -> "1000000.00".
 */
export function formatUpiAmountPaise(amountPaise: Paise): string {
  const checked = assertPaise(amountPaise, "UPI amount");
  if (checked < 0) {
    throw new CoreError("INVALID_AMOUNT", "UPI amount cannot be negative.");
  }
  const rupees = Math.floor(checked / 100);
  const paise = checked % 100;
  return `${rupees}.${String(paise).padStart(2, "0")}`;
}

/**
 * Builds an NPCI `upi://pay` intent URL using pure integer paise formatting and strict RFC 3986
 * percent-encoding (spec 003 D7, T009).
 */
export function buildBillUpiIntent(input: {
  vpa: string;
  payeeName: string;
  amountPaise: Paise;
  billNo?: string | null;
}): string {
  const vpa = input.vpa.trim();
  if (!vpa) {
    throw new CoreError("UPI_NOT_SET_UP", "Shop UPI VPA is not configured.");
  }
  const payeeName = input.payeeName.trim() || "Shop";
  const amountText = formatUpiAmountPaise(input.amountPaise);
  const pairs: Array<[string, string]> = [
    ["pa", vpa],
    ["pn", payeeName],
    ["am", amountText],
    ["cu", "INR"],
  ];
  const note = input.billNo?.trim();
  if (note) {
    pairs.push(["tn", note]);
  }
  const query = pairs.map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join("&");
  return `upi://pay?${query}`;
}
