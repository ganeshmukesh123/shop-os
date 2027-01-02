import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

export type LedgerEntryType =
  | "opening_balance"
  | "bill_credit"
  | "bill_cancel_reverse"
  | "bill_edit_reverse"
  | "credit_note"
  | "payment"
  | "payment_reverse"
  | "adjustment"
  | "purchase_bill"
  | "debit_note"
  | "payment_out";

export type LedgerSignRule = "positive" | "negative" | "either";

export const LEDGER_ENTRY_SIGN: Readonly<Record<LedgerEntryType, LedgerSignRule>> = {
  opening_balance: "either",
  bill_credit: "positive",
  bill_cancel_reverse: "negative",
  bill_edit_reverse: "negative",
  credit_note: "negative",
  payment: "negative",
  payment_reverse: "positive",
  adjustment: "either",
  purchase_bill: "negative",
  debit_note: "positive",
  payment_out: "positive",
};

export interface ILedgerSumEntry {
  entryType?: LedgerEntryType;
  amountPaise: Paise;
}

export function assertLedgerEntrySign(entryType: LedgerEntryType, amountPaise: Paise): Paise {
  assertPaise(amountPaise, "ledger entry amount");
  if (amountPaise === 0) {
    throw new CoreError("INVALID_AMOUNT", "Ledger entry amount cannot be zero");
  }
  const signRule = LEDGER_ENTRY_SIGN[entryType];
  if (signRule === "positive" && amountPaise < 0) {
    throw new CoreError("INVALID_AMOUNT", `${entryType} must be positive`);
  }
  if (signRule === "negative" && amountPaise > 0) {
    throw new CoreError("INVALID_AMOUNT", `${entryType} must be negative`);
  }
  return amountPaise;
}

export function sumLedger(entries: readonly ILedgerSumEntry[]): Paise {
  let total = 0;
  for (const entry of entries) {
    const validAmount = entry.entryType
      ? assertLedgerEntrySign(entry.entryType, entry.amountPaise)
      : assertPaise(entry.amountPaise, "ledger entry amount");
    total = assertPaise(total + validAmount, "ledger balance");
  }
  return total;
}
