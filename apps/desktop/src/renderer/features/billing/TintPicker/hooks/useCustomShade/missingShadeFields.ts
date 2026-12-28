import { parseQuantity } from "@shopos/core";
import type { ICustomShadeDraft } from "./types";

/** The amount typed in ml, in thousandths; 0 when missing or unreadable. */
export const amountMilliOf = (amountText: string) => parseQuantity(amountText) ?? 0;

/** Which fields to mark while "the shade is incomplete" is shown (issue 269). */
export function missingShadeFields(draft: ICustomShadeDraft, isIncomplete: boolean) {
  return {
    isNameMissing: isIncomplete && draft.name.trim() === "",
    isColorantMissing: isIncomplete && draft.colorants.length === 0,
    isAmountMissing: (amountText: string) => isIncomplete && amountMilliOf(amountText) <= 0,
  };
}
