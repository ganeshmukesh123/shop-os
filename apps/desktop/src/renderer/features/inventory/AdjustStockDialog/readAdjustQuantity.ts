import { parseQuantity } from "@shopos/core";

/**
 * The quantity typed, in thousandths, or null if unreadable. A leading minus removes stock, and is
 * allowed only in "add" mode.
 */
export function readAdjustQuantity(mode: "add" | "set", quantityText: string): number | null {
  const isRemoval = mode === "add" && quantityText.trim().startsWith("-");
  const quantityMilli = parseQuantity(isRemoval ? quantityText.trim().slice(1) : quantityText);
  if (quantityMilli === null) return null;
  return isRemoval ? -quantityMilli : quantityMilli;
}
