import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { approvalRequest } from "./auditSchema";
import { appUser } from "./controlSchema";
import { party } from "./partySchema";
import { base } from "./schemaBase";
import { numberSeries } from "./schema";

/** Lookup table for party_ledger_entry.entry_type; sign rules checked by insert trigger. */
export const ledgerEntryType = sqliteTable(
  "ledger_entry_type",
  {
    ...base,
    code: text("code").notNull(),
    sign: text("sign").notNull(),
  },
  (tableColumns) => [
    uniqueIndex("ledger_entry_type_business_code_uq").on(
      tableColumns.businessId,
      tableColumns.code,
    ),
    check("ledger_entry_type_code_len", sql`length(${tableColumns.code}) between 1 and 40`),
    check(
      "ledger_entry_type_sign_enum",
      sql`${tableColumns.sign} in ('positive','negative','either')`,
    ),
  ],
);

/** Append-only khata ledger (triggers reject UPDATE/DELETE and enforce entry_type sign). */
export const partyLedgerEntry = sqliteTable(
  "party_ledger_entry",
  {
    ...base,
    partyId: text("party_id")
      .notNull()
      .references(() => party.id),
    entryType: text("entry_type").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    docType: text("doc_type"),
    docId: text("doc_id"),
    businessDate: text("business_date").notNull(),
    note: text("note"),
    approvalId: text("approval_id").references(() => approvalRequest.id),
    importBatchId: text("import_batch_id"),
    userId: text("user_id").references(() => appUser.id),
    deviceId: text("device_id").notNull(),
    occurredAt: integer("occurred_at").notNull(),
  },
  (tableColumns) => [
    foreignKey({
      columns: [tableColumns.businessId, tableColumns.entryType],
      foreignColumns: [ledgerEntryType.businessId, ledgerEntryType.code],
    }),
    index("party_ledger_entry_party_date_idx").on(tableColumns.partyId, tableColumns.businessDate),
    index("party_ledger_entry_doc_idx").on(tableColumns.docType, tableColumns.docId),
    uniqueIndex("party_ledger_opening_once_uq")
      .on(tableColumns.partyId)
      .where(sql`${tableColumns.entryType} = 'opening_balance'`),
    check("party_ledger_entry_nonzero", sql`${tableColumns.amountPaise} <> 0`),
    check(
      "party_ledger_entry_doc_type",
      sql`${tableColumns.docType} is null or ${tableColumns.docType} in ('bill','payment','sales_return','import_batch','purchase_bill','debit_note')`,
    ),
    check(
      "party_ledger_entry_date_format",
      sql`${tableColumns.businessDate} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
    check(
      "party_ledger_entry_note_len",
      sql`${tableColumns.note} is null or length(${tableColumns.note}) <= 200`,
    ),
    check(
      "party_ledger_entry_note_required",
      sql`${tableColumns.entryType} not in ('adjustment','payment_reverse') or (${tableColumns.note} is not null and length(trim(${tableColumns.note})) > 0)`,
    ),
    check(
      "party_ledger_entry_approval_required",
      sql`${tableColumns.entryType} <> 'adjustment' or ${tableColumns.approvalId} is not null`,
    ),
  ],
);

/** Append-only allocations linking settling entries (credits) to settled entries (debts). */
export const ledgerAllocation = sqliteTable(
  "ledger_allocation",
  {
    ...base,
    settlingEntryId: text("settling_entry_id")
      .notNull()
      .references(() => partyLedgerEntry.id),
    settledEntryId: text("settled_entry_id")
      .notNull()
      .references(() => partyLedgerEntry.id),
    amountPaise: integer("amount_paise").notNull(),
  },
  (tableColumns) => [
    index("ledger_allocation_settled_idx").on(tableColumns.settledEntryId),
    index("ledger_allocation_settling_idx").on(tableColumns.settlingEntryId),
    check("ledger_allocation_nonzero", sql`${tableColumns.amountPaise} <> 0`),
    check(
      "ledger_allocation_distinct",
      sql`${tableColumns.settlingEntryId} <> ${tableColumns.settledEntryId}`,
    ),
  ],
);

/** Rebuildable projection of SUM(party_ledger_entry.amount_paise) per party. */
export const partyBalance = sqliteTable(
  "party_balance",
  {
    ...base,
    partyId: text("party_id")
      .notNull()
      .references(() => party.id),
    balancePaise: integer("balance_paise").notNull().default(0),
  },
  (tableColumns) => [uniqueIndex("party_balance_party_uq").on(tableColumns.partyId)],
);

/** Append-only payment receipts (direction = 'in' in 004; 'out' in 009). */
export const payment = sqliteTable(
  "payment",
  {
    ...base,
    clientPaymentId: text("client_payment_id").notNull(),
    direction: text("direction").notNull().default("in"),
    partyId: text("party_id")
      .notNull()
      .references(() => party.id),
    mode: text("mode").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    reference: text("reference"),
    chequeNo: text("cheque_no"),
    chequeBank: text("cheque_bank"),
    chequeDate: text("cheque_date"),
    receiptNo: text("receipt_no").notNull(),
    numberSeriesId: text("number_series_id")
      .notNull()
      .references(() => numberSeries.id),
    seq: integer("seq").notNull(),
    businessDate: text("business_date").notNull(),
    receivedAt: integer("received_at").notNull(),
    userId: text("user_id").references(() => appUser.id),
    deviceId: text("device_id").notNull(),
  },
  (tableColumns) => [
    uniqueIndex("payment_client_id_uq").on(tableColumns.shopId, tableColumns.clientPaymentId),
    uniqueIndex("payment_receipt_no_uq").on(tableColumns.shopId, tableColumns.receiptNo),
    uniqueIndex("payment_upi_ref_uq")
      .on(tableColumns.businessId, tableColumns.reference)
      .where(sql`${tableColumns.mode} = 'upi'`),
    index("payment_party_date_idx").on(tableColumns.partyId, tableColumns.businessDate),
    check("payment_direction_enum", sql`${tableColumns.direction} in ('in','out')`),
    check(
      "payment_mode_enum",
      sql`${tableColumns.mode} in ('cash','upi','cheque','bank_transfer')`,
    ),
    check("payment_amount_pos", sql`${tableColumns.amountPaise} > 0`),
    check(
      "payment_ref_required",
      sql`${tableColumns.mode} not in ('upi','bank_transfer') or (${tableColumns.reference} is not null and length(trim(${tableColumns.reference})) > 0)`,
    ),
    check(
      "payment_cheque_required",
      sql`${tableColumns.mode} <> 'cheque' or (${tableColumns.chequeNo} is not null and length(trim(${tableColumns.chequeNo})) > 0 and ${tableColumns.chequeBank} is not null and length(trim(${tableColumns.chequeBank})) > 0 and ${tableColumns.chequeDate} is not null and ${tableColumns.chequeDate} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')`,
    ),
    check("payment_receipt_len", sql`length(${tableColumns.receiptNo}) between 1 and 16`),
    check(
      "payment_date_format",
      sql`${tableColumns.businessDate} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
  ],
);

/** Append-only log of prepared statements, reminders, and receipts. */
export const reminderLog = sqliteTable(
  "reminder_log",
  {
    ...base,
    partyId: text("party_id")
      .notNull()
      .references(() => party.id),
    kind: text("kind").notNull(),
    templateCode: text("template_code").notNull(),
    language: text("language").notNull(),
    channel: text("channel").notNull(),
    phone: text("phone").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    preparedAt: integer("prepared_at").notNull(),
    userId: text("user_id").references(() => appUser.id),
  },
  (tableColumns) => [
    index("reminder_log_party_time_idx").on(tableColumns.partyId, tableColumns.preparedAt),
    check(
      "reminder_log_kind_enum",
      sql`${tableColumns.kind} in ('statement','reminder','receipt')`,
    ),
    check("reminder_log_language_enum", sql`${tableColumns.language} in ('en','hi')`),
    check("reminder_log_channel_enum", sql`${tableColumns.channel} in ('whatsapp_link','print')`),
  ],
);

/** Editable English and Hindi reminder and statement message templates. */
export const messageTemplate = sqliteTable(
  "message_template",
  {
    ...base,
    code: text("code").notNull(),
    kind: text("kind").notNull(),
    language: text("language").notNull(),
    body: text("body").notNull(),
    isActive: integer("is_active").notNull().default(1),
  },
  (tableColumns) => [
    uniqueIndex("message_template_business_code_uq").on(tableColumns.businessId, tableColumns.code),
    check("message_template_kind_enum", sql`${tableColumns.kind} in ('reminder','statement')`),
    check("message_template_language_enum", sql`${tableColumns.language} in ('en','hi')`),
    check("message_template_body_len", sql`length(${tableColumns.body}) between 1 and 1000`),
    check("message_template_active_bool", sql`${tableColumns.isActive} in (0, 1)`),
  ],
);
