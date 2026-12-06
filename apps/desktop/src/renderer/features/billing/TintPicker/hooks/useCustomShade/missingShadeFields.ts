import { parseQuantity } from "@shopos/core";
import { uiText } from "../../../../../shared/text/strings";
import type { ICustomShadeDraft } from "./types";

/** The amount typed in ml, in thousandths; 0 when missing or unreadable. */
export const amountMilliOf = (amountText: string) => parseQuantity(amountText) ?? 0;

/** Which fields to mark while "the shade is incomplete" is the message shown (issue 269). */
export function missingShadeFields(draft: ICustomShadeDraft, error: string | null) {
  const isIncompleteShown = error === uiText.bill.tintPicker.custom.incomplete;
  return {
    isNameMissing: isIncompleteShown && draft.name.trim() === "",
    isColorantMissing: isIncompleteShown && draft.colorants.length === 0,
    isAmountMissing: (amountText: string) => isIncompleteShown && amountMilliOf(amountText) <= 0,
  };
}
