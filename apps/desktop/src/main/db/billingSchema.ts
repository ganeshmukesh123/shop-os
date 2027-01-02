import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { approvalRequest } from "./auditSchema";
import { appUser } from "./controlSchema";
import { itemVariant } from "./itemSchema";
import { party } from "./partySchema";
import { base } from "./schemaBase";
import { location } from "./stockSchema";
import { priceTier } from "./variantDetailSchema";
import { bill, billLine, billTender, numberSeries } from "./schema";

export const quotation = sqliteTable(
  "quotation",
  {
    ...base,
    quotationNo: text("quotation_no").notNull(),
    numberSeriesId: text("number_series_id")
      .notNull()
      .references(() => numberSeries.id),
    seq: integer("seq").notNull(),
    versionNo: integer("version_no").notNull().default(1),
    previousVersionId: text("previous_version_id"),
    partyId: text("party_id").references(() => party.id),
    customerName: text("customer_name"),
    priceTierId: text("price_tier_id").references(() => priceTier.id),
    validUntil: text("valid_until").notNull(),
    subtotalPaise: integer("subtotal_paise").notNull(),
    billDiscountPaise: integer("bill_discount_paise").notNull().default(0),
    roundOffPaise: integer("round_off_paise").notNull().default(0),
    totalPaise: integer("total_paise").notNull(),
    businessDate: text("business_date").notNull(),
    quotedAt: integer("quoted_at").notNull(),
    userId: text("user_id").references(() => appUser.id),
    deviceId: text("device_id").notNull(),
    clientQuoteId: text("client_quote_id"),
  },
  (tableColumns) => [
    uniqueIndex("quotation_no_ver_uq").on(
      tableColumns.shopId,
      tableColumns.quotationNo,
      tableColumns.versionNo,
    ),
    uniqueIndex("quotation_client_id_uq").on(tableColumns.shopId, tableColumns.clientQuoteId),
    index("quotation_prev_idx").on(tableColumns.previousVersionId),
    check("quotation_no_len", sql`length(${tableColumns.quotationNo}) between 1 and 16`),
    check("quotation_ver_pos", sql`${tableColumns.versionNo} >= 1`),
    check(
      "quotation_valid_date_fmt",
      sql`${tableColumns.validUntil} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
    check(
      "quotation_date_fmt",
      sql`${tableColumns.businessDate} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
  ],
);

export const quotationLine = sqliteTable(
  "quotation_line",
  {
    ...base,
    quotationId: text("quotation_id")
      .notNull()
      .references(() => quotation.id),
    lineNo: integer("line_no").notNull(),
    variantId: text("variant_id")
      .notNull()
      .references(() => itemVariant.id),
    itemNameSnapshot: text("item_name_snapshot").notNull(),
    unitSnapshot: text("unit_snapshot").notNull(),
    qtyBaseMilli: integer("qty_base_milli").notNull(),
    enteredUom: text("entered_uom"),
    qtyEnteredMilli: integer("qty_entered_milli"),
    unitPricePaise: integer("unit_price_paise").notNull(),
    lineDiscountPaise: integer("line_discount_paise").notNull().default(0),
    amountPaise: integer("amount_paise").notNull(),
  },
  (tableColumns) => [
    index("quotation_line_quote_idx").on(tableColumns.quotationId),
    check("quotation_line_qty_pos", sql`${tableColumns.qtyBaseMilli} > 0`),
    check("quotation_line_price_nonneg", sql`${tableColumns.unitPricePaise} >= 0`),
    check("quotation_line_disc_nonneg", sql`${tableColumns.lineDiscountPaise} >= 0`),
  ],
);

export const tenderResolution = sqliteTable(
  "tender_resolution",
  {
    ...base,
    tenderId: text("tender_id")
      .notNull()
      .references(() => billTender.id),
    kind: text("kind").notNull(),
    reference: text("reference"),
    replacementMode: text("replacement_mode"),
    replacementReference: text("replacement_reference"),
    approvalId: text("approval_id").references(() => approvalRequest.id),
    userId: text("user_id").references(() => appUser.id),
    resolvedAt: integer("resolved_at").notNull(),
  },
  (tableColumns) => [
    uniqueIndex("tender_resolution_tender_uq").on(tableColumns.tenderId),
    check("tender_resolution_kind", sql`${tableColumns.kind} in ('confirmed','replaced')`),
    check(
      "tender_resolution_confirmed_ref",
      sql`${tableColumns.kind} <> 'confirmed' or (${tableColumns.reference} is not null and length(trim(${tableColumns.reference})) between 1 and 40)`,
    ),
    check(
      "tender_resolution_replaced_mode",
      sql`${tableColumns.kind} <> 'replaced' or ${tableColumns.replacementMode} in ('cash','card','upi','credit')`,
    ),
  ],
);

export const upiReference = sqliteTable(
  "upi_reference",
  {
    ...base,
    reference: text("reference").notNull(),
    sourceKind: text("source_kind").notNull(),
    sourceId: text("source_id").notNull(),
  },
  (tableColumns) => [
    uniqueIndex("upi_reference_business_ref_uq").on(
      tableColumns.businessId,
      tableColumns.reference,
    ),
    check("upi_reference_len", sql`length(trim(${tableColumns.reference})) between 1 and 40`),
    check(
      "upi_reference_source_kind",
      sql`${tableColumns.sourceKind} in ('bill_tender','tender_resolution','replacement')`,
    ),
  ],
);

export const heldBill = sqliteTable(
  "held_bill",
  {
    ...base,
    counterCode: text("counter_code").notNull(),
    label: text("label"),
    payload: text("payload").notNull(),
    heldAt: integer("held_at").notNull(),
  },
  (tableColumns) => [
    index("held_bill_counter_idx").on(tableColumns.counterCode),
    check(
      "held_bill_label_len",
      sql`${tableColumns.label} is null or length(${tableColumns.label}) <= 40`,
    ),
  ],
);

export const salesReturn = sqliteTable(
  "sales_return",
  {
    ...base,
    returnNo: text("return_no").notNull(),
    numberSeriesId: text("number_series_id")
      .notNull()
      .references(() => numberSeries.id),
    seq: integer("seq").notNull(),
    clientReturnId: text("client_return_id").notNull(),
    billId: text("bill_id").references(() => bill.id),
    partyId: text("party_id").references(() => party.id),
    approvalId: text("approval_id").references(() => approvalRequest.id),
    refundMode: text("refund_mode").notNull(),
    refundTotalPaise: integer("refund_total_paise").notNull(),
    reason: text("reason").notNull(),
    businessDate: text("business_date").notNull(),
    returnedAt: integer("returned_at").notNull(),
    userId: text("user_id").references(() => appUser.id),
    deviceId: text("device_id").notNull(),
  },
  (tableColumns) => [
    uniqueIndex("sales_return_no_uq").on(tableColumns.shopId, tableColumns.returnNo),
    uniqueIndex("sales_return_client_id_uq").on(tableColumns.shopId, tableColumns.clientReturnId),
    index("sales_return_bill_idx").on(tableColumns.billId),
    check("sales_return_no_len", sql`length(${tableColumns.returnNo}) between 1 and 16`),
    check(
      "sales_return_bill_or_approval",
      sql`${tableColumns.billId} is not null or ${tableColumns.approvalId} is not null`,
    ),
    check(
      "sales_return_refund_mode",
      sql`${tableColumns.refundMode} in ('cash','upi','credit_note')`,
    ),
    check("sales_return_total_nonneg", sql`${tableColumns.refundTotalPaise} >= 0`),
    check("sales_return_reason_len", sql`length(trim(${tableColumns.reason})) between 1 and 200`),
    check(
      "sales_return_date_fmt",
      sql`${tableColumns.businessDate} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
  ],
);

export const salesReturnLine = sqliteTable(
  "sales_return_line",
  {
    ...base,
    returnId: text("return_id")
      .notNull()
      .references(() => salesReturn.id),
    billLineId: text("bill_line_id").references(() => billLine.id),
    variantId: text("variant_id")
      .notNull()
      .references(() => itemVariant.id),
    qtyBaseMilli: integer("qty_base_milli").notNull(),
    refundPaise: integer("refund_paise").notNull(),
    toLocationId: text("to_location_id")
      .notNull()
      .references(() => location.id),
    writeDownPaise: integer("write_down_paise"),
    approvalId: text("approval_id").references(() => approvalRequest.id),
  },
  (tableColumns) => [
    index("sales_return_line_return_idx").on(tableColumns.returnId),
    index("sales_return_line_bill_line_idx").on(tableColumns.billLineId),
    check("sales_return_line_qty_pos", sql`${tableColumns.qtyBaseMilli} > 0`),
    check("sales_return_line_refund_nonneg", sql`${tableColumns.refundPaise} >= 0`),
  ],
);

export const creditNote = sqliteTable(
  "credit_note",
  {
    ...base,
    creditNoteNo: text("credit_note_no").notNull(),
    numberSeriesId: text("number_series_id")
      .notNull()
      .references(() => numberSeries.id),
    seq: integer("seq").notNull(),
    returnId: text("return_id")
      .notNull()
      .references(() => salesReturn.id),
    partyId: text("party_id")
      .notNull()
      .references(() => party.id),
    amountPaise: integer("amount_paise").notNull(),
    businessDate: text("business_date").notNull(),
    issuedAt: integer("issued_at").notNull(),
    userId: text("user_id").references(() => appUser.id),
    deviceId: text("device_id").notNull(),
  },
  (tableColumns) => [
    uniqueIndex("credit_note_no_uq").on(tableColumns.shopId, tableColumns.creditNoteNo),
    uniqueIndex("credit_note_return_uq").on(tableColumns.returnId),
    check("credit_note_no_len", sql`length(${tableColumns.creditNoteNo}) between 1 and 16`),
    check("credit_note_amount_pos", sql`${tableColumns.amountPaise} > 0`),
    check(
      "credit_note_date_fmt",
      sql`${tableColumns.businessDate} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
  ],
);

export const unmetDemand = sqliteTable(
  "unmet_demand",
  {
    ...base,
    text: text("text"),
    variantId: text("variant_id").references(() => itemVariant.id),
    partyId: text("party_id").references(() => party.id),
    counterCode: text("counter_code").notNull(),
    recordedAt: integer("recorded_at").notNull(),
  },
  (tableColumns) => [
    index("unmet_demand_recorded_idx").on(tableColumns.recordedAt),
    check(
      "unmet_demand_text_or_variant",
      sql`(${tableColumns.text} is not null and length(trim(${tableColumns.text})) between 1 and 120) or ${tableColumns.variantId} is not null`,
    ),
  ],
);
