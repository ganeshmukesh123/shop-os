import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";
import { toWhatsAppPhone } from "./phone";

/** Builds a safe click-to-chat WhatsApp URL for an Indian 10-digit phone number. */
export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const waPhone = toWhatsAppPhone(rawPhone);
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
}

/** Builds an NPCI `upi://pay` link for a positive integer paise amount. */
export function buildUpiIntent(input: {
  vpa: string;
  payeeName: string;
  amountPaise: Paise;
  note?: string;
}): string {
  const vpa = input.vpa.trim();
  if (!vpa) throw new CoreError("UPI_NOT_SET_UP", "Shop UPI VPA is not configured.");
  assertPaise(input.amountPaise, "UPI amount");
  const rupees = (Math.abs(input.amountPaise) / 100).toFixed(2);
  const params = new URLSearchParams({
    pa: vpa,
    pn: input.payeeName.trim() || "Shop",
    am: rupees,
    cu: "INR",
  });
  if (input.note?.trim()) params.set("tn", input.note.trim());
  return `upi://pay?${params.toString()}`;
}
