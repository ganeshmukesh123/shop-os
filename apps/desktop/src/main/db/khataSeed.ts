import type { Handle } from "./connection";
import { newId, nowMs } from "./ids";
import { ledgerEntryType, messageTemplate } from "./khataSchema";

export const SEEDED_LEDGER_ENTRY_TYPES = [
  { code: "opening_balance", sign: "either" },
  { code: "bill_credit", sign: "positive" },
  { code: "bill_cancel_reverse", sign: "negative" },
  { code: "bill_edit_reverse", sign: "negative" },
  { code: "credit_note", sign: "negative" },
  { code: "payment", sign: "negative" },
  { code: "payment_reverse", sign: "positive" },
  { code: "adjustment", sign: "either" },
] as const;

export const SEEDED_MESSAGE_TEMPLATES = [
  {
    code: "reminder_en",
    kind: "reminder",
    language: "en",
    body: "Namaste {name}, your overdue balance at {shop_name} is {amount} (oldest bill {oldest_bill}). Please pay via UPI {upi_id}. Thank you.",
  },
  {
    code: "reminder_hi",
    kind: "reminder",
    language: "hi",
    body: "नमस्ते {name}, {shop_name} में आपका बकाया {amount} है (सबसे पुराना बिल {oldest_bill})। कृपया UPI {upi_id} पर भुगतान करें। धन्यवाद।",
  },
  {
    code: "statement_en",
    kind: "statement",
    language: "en",
    body: "Namaste {name}, please find your account statement from {shop_name}. Closing balance: {amount}. UPI: {upi_id}.",
  },
  {
    code: "statement_hi",
    kind: "statement",
    language: "hi",
    body: "नमस्ते {name}, कृपया {shop_name} का खाता विवरण देखें। कुल बकाया: {amount}। UPI: {upi_id}।",
  },
] as const;

/** Seeds feature 004 ledger entry types and default English/Hindi message templates for a new shop. */
export function insertKhataSeed(
  transaction: Handle,
  shop: { businessId: string; shopId: string },
): void {
  const now = nowMs();
  const stamp = { ...shop, createdAt: now, updatedAt: now };
  transaction
    .insert(ledgerEntryType)
    .values(SEEDED_LEDGER_ENTRY_TYPES.map((entry) => ({ id: newId(), ...stamp, ...entry })))
    .run();
  transaction
    .insert(messageTemplate)
    .values(
      SEEDED_MESSAGE_TEMPLATES.map((template) => ({
        id: newId(),
        ...stamp,
        ...template,
        isActive: 1,
      })),
    )
    .run();
}
