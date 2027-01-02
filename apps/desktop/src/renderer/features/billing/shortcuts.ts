import { uiText } from "../../shared/text/strings";

export type BillingShortcutId =
  | "help"
  | "newBill"
  | "holdBill"
  | "recallBill"
  | "quoteMode"
  | "returnMode"
  | "customer"
  | "pay"
  | "saveAndPrint"
  | "saveOnly"
  | "escape"
  | "arrows"
  | "enter"
  | "lineDiscount"
  | "billDiscount"
  | "switchBatch"
  | "unmetDemand";

export interface IBillingShortcut {
  id: BillingShortcutId;
  keyLabel: string;
  action: string;
  worksWhen: string;
}

const text = uiText.advancedBilling.shortcuts;

/** Single source of truth for counter shortcuts (specs/003-advanced-billing/contracts/keyboard-shortcuts.md). */
export const BILLING_SHORTCUTS: readonly IBillingShortcut[] = [
  { id: "help", keyLabel: "F1", action: text.actions.help, worksWhen: text.when.always },
  { id: "newBill", keyLabel: "F2", action: text.actions.newBill, worksWhen: text.when.billScreen },
  { id: "holdBill", keyLabel: "F3", action: text.actions.holdBill, worksWhen: text.when.hasLines },
  {
    id: "recallBill",
    keyLabel: "F4",
    action: text.actions.recallBill,
    worksWhen: text.when.hasHeld,
  },
  {
    id: "quoteMode",
    keyLabel: "F5",
    action: text.actions.quoteMode,
    worksWhen: text.when.billScreen,
  },
  {
    id: "returnMode",
    keyLabel: "F6",
    action: text.actions.returnMode,
    worksWhen: text.when.billScreen,
  },
  {
    id: "customer",
    keyLabel: "F7",
    action: text.actions.customer,
    worksWhen: text.when.billScreen,
  },
  { id: "pay", keyLabel: "F8", action: text.actions.pay, worksWhen: text.when.hasLines },
  {
    id: "saveAndPrint",
    keyLabel: "F9",
    action: text.actions.saveAndPrint,
    worksWhen: text.when.tendersMatch,
  },
  {
    id: "saveOnly",
    keyLabel: "F10",
    action: text.actions.saveOnly,
    worksWhen: text.when.tendersMatch,
  },
  { id: "escape", keyLabel: "Esc", action: text.actions.escape, worksWhen: text.when.panelOpen },
  {
    id: "arrows",
    keyLabel: "Up, Down, Left, Right",
    action: text.actions.arrows,
    worksWhen: text.when.gridOrList,
  },
  { id: "enter", keyLabel: "Enter", action: text.actions.enter, worksWhen: text.when.searchOrGrid },
  {
    id: "lineDiscount",
    keyLabel: "Ctrl+D",
    action: text.actions.lineDiscount,
    worksWhen: text.when.lineSelected,
  },
  {
    id: "billDiscount",
    keyLabel: "Ctrl+Shift+D",
    action: text.actions.billDiscount,
    worksWhen: text.when.billScreen,
  },
  {
    id: "switchBatch",
    keyLabel: "Ctrl+B",
    action: text.actions.switchBatch,
    worksWhen: text.when.multiBatch,
  },
  {
    id: "unmetDemand",
    keyLabel: "Ctrl+U",
    action: text.actions.unmetDemand,
    worksWhen: text.when.noMatch,
  },
];

const FUNCTION_KEY_MAP: Record<string, BillingShortcutId> = {
  F1: "help",
  F2: "newBill",
  F3: "holdBill",
  F4: "recallBill",
  F5: "quoteMode",
  F6: "returnMode",
  F7: "customer",
  F8: "pay",
  F9: "saveAndPrint",
  F10: "saveOnly",
};

/** Maps a browser KeyboardEvent to its counter shortcut id, or null when not a global shortcut. */
export function matchBillingShortcut(keyboardEvent: KeyboardEvent): BillingShortcutId | null {
  if (!keyboardEvent.ctrlKey && !keyboardEvent.metaKey && !keyboardEvent.altKey) {
    const fnMatch = FUNCTION_KEY_MAP[keyboardEvent.key];
    if (fnMatch) return fnMatch;
    if (keyboardEvent.key === "Escape") return "escape";
  }
  const hasModifier = keyboardEvent.ctrlKey || keyboardEvent.metaKey;
  if (!hasModifier || keyboardEvent.altKey) return null;

  const lower = keyboardEvent.key.toLowerCase();
  if (lower === "d" && keyboardEvent.shiftKey) return "billDiscount";
  if (lower === "d" && !keyboardEvent.shiftKey) return "lineDiscount";
  if (lower === "b" && !keyboardEvent.shiftKey) return "switchBatch";
  if (lower === "u" && !keyboardEvent.shiftKey) return "unmetDemand";
  return null;
}
