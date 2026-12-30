import { CoreError, validPin } from "@shopos/core";

// Disposable shopos-test-pins.sqlite only. Never convert existing hashes on sign-in.
export async function encodeTestPin(pin: string) {
  if (!validPin(pin)) throw new CoreError("INVALID_PIN", "Enter 4 to 6 digits.");
  return pin;
}
export async function verifyTestPin(pin: string, stored: string) {
  return validPin(pin) && pin === stored;
}
