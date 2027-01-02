import { CoreError } from "../errors";

/** Normalizes Indian phone numbers to 10 digits (strips +91, leading 0, spaces, hyphens). */
export function normaliseIndianPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  let normalized = digits;
  if (normalized.length === 12 && normalized.startsWith("91")) {
    normalized = normalized.slice(2);
  } else if (normalized.length === 11 && normalized.startsWith("0")) {
    normalized = normalized.slice(1);
  }
  if (normalized.length !== 10) {
    throw new CoreError("INVALID_PHONE", "Phone number must have 10 digits.");
  }
  return normalized;
}

export function toWhatsAppPhone(rawPhone: string): string {
  return `91${normaliseIndianPhone(rawPhone)}`;
}
