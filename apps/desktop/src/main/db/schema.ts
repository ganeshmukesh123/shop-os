import { approvalRequest } from "./auditSchema";
import { appUser } from "./controlSchema";
import { party } from "./partySchema";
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
import { base } from "./schemaBase";

import { itemVariant } from "./itemSchema";
import { docKind, tenderMode, tenderStatus } from "./lookupSchema";
import { tintFormula, tintShade } from "./tintSchema";
import { itemBatch, priceTier } from "./variantDetailSchema";

// Feature 002 tables live in their own files; drizzle-kit reads them through these re-exports.
export * from "./catalogueSchema";
export * from "./itemSchema";
export * from "./lookupSchema";
export * from "./mergeLogSchema";
export * from "./stockSchema";
export * from "./tintSchema";
export * from "./variantDetailSchema";

export const bill = sqliteTable(
  "bill",
  {
    ...base,
    userId: text("user_id").references(() => appUser.id),
    // The id of the device that saved the bill (the shop profile's device id on this release)
    deviceId: text("device_id").notNull(),
    // counter_code: the counter or series the bill was made at, for example C1
    counterCode: text("counter_code").notNull(),
    billNo: text("bill_no").notNull(),
    financialYear: text("financial_year").notNull(),
    // The series this bill's number came from (counter, financial year, template)
    numberSeriesId: text("number_series_id")
      .notNull()
      .references(() => numberSeries.id),
    seq: integer("seq").notNull(),
    // billed_at: the UTC instant the bill was saved, epoch milliseconds
    billedAt: integer("billed_at").notNull(),
    // business_date: that instant's calendar date in the shop's time zone (YYYY-MM-DD), worked out once
    businessDate: text("business_date").notNull(),
    partyId: text("party_id").references(() => party.id),
    customerName: text("customer_name"),
    // Idempotency key from the screen that started the bill; unique per shop. Null only for bills saved before it existed.
    clientBillId: text("client_bill_id"),
    subtotalPaise: integer("subtotal_paise").notNull(),
    billDiscountPaise: integer("bill_discount_paise").notNull(),
    // round_off_paise: signed difference to the nearest rupee, 0 when rounding is off (FR-010a)
    roundOffPaise: integer("round_off_paise").notNull().default(0),
    totalPaise: integer("total_paise").notNull(),
    // doc_title: the heading printed on this bill, stored so a reprint is identical (FR-015a)
    docTitle: text("doc_title").notNull().default("Estimate"),
    // time_zone: the shop's zone when the bill was saved; its date and time are always shown in it,
    // so a reprint matches even after the shop changes its zone (FR-019a)
    timeZone: text("time_zone").notNull().default("Asia/Kolkata"),
    // status: posted or cancelled
    status: text("status").notNull(),
    cancelReason: text("cancel_reason"),
    cancelledAt: integer("cancelled_at"),
    // Spec 003 (migration 0031): bill versioning, pricing tier, place of supply, quotation & cancel approval
    versionNo: integer("version_no").notNull().default(1),
    previousVersionId: text("previous_version_id"),
    editReason: text("edit_reason"),
    priceTierId: text("price_tier_id").references(() => priceTier.id),
    placeOfSupplyState: text("place_of_supply_state").notNull().default("27"),
    quotationId: text("quotation_id"),
    cancelApprovalId: text("cancel_approval_id").references(() => approvalRequest.id),
    hlc: text("hlc"),
  },
  (tableColumns) => [
    uniqueIndex("bill_no_uq").on(
      tableColumns.shopId,
      tableColumns.billNo,
      tableColumns.versionNo,
      tableColumns.deviceId,
    ),
    uniqueIndex("bill_counter_fy_seq_uq").on(
      tableColumns.counterCode,
      tableColumns.financialYear,
      tableColumns.seq,
      tableColumns.versionNo,
      tableColumns.deviceId,
    ),
    uniqueIndex("bill_client_bill_id_uq").on(tableColumns.shopId, tableColumns.clientBillId),
    index("bill_business_date_idx").on(tableColumns.businessDate),
    index("bill_customer_idx").on(tableColumns.customerName),
    index("bill_prev_version_idx").on(tableColumns.previousVersionId),
    index("bill_party_date_idx").on(tableColumns.partyId, tableColumns.businessDate),
    check("bill_no_len", sql`length(${tableColumns.billNo}) <= 16`),
    check(
      "bill_version_rules",
      sql`(${tableColumns.versionNo} = 1 and ${tableColumns.previousVersionId} is null) or (${tableColumns.versionNo} > 1 and ${tableColumns.previousVersionId} is not null and ${tableColumns.editReason} is not null and length(trim(${tableColumns.editReason})) between 1 and 200)`,
    ),
    check(
      "bill_business_date_format",
      sql`${tableColumns.businessDate} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
    check("bill_status", sql`${tableColumns.status} in ('posted','cancelled')`),
    check(
      "bill_cancel_reason_required",
      sql`${tableColumns.status} <> 'cancelled' or (${tableColumns.cancelReason} is not null and length(trim(${tableColumns.cancelReason})) > 0)`,
    ),
    check(
      "bill_discount_range",
      sql`${tableColumns.billDiscountPaise} >= 0 and ${tableColumns.billDiscountPaise} <= ${tableColumns.subtotalPaise}`,
    ),
    check("bill_round_off_range", sql`abs(${tableColumns.roundOffPaise}) <= 50`),
    check(
      "bill_total_eq",
      sql`${tableColumns.totalPaise} = ${tableColumns.subtotalPaise} - ${tableColumns.billDiscountPaise} + ${tableColumns.roundOffPaise}`,
    ),
    check("bill_doc_title_len", sql`length(trim(${tableColumns.docTitle})) between 1 and 30`),
    check("bill_time_zone_len", sql`length(${tableColumns.timeZone}) between 1 and 64`),
  ],
);

export const billLine = sqliteTable(
  "bill_line",
  {
    ...base,
    billId: text("bill_id")
      .notNull()
      .references(() => bill.id),
    lineNo: integer("line_no").notNull(),
    variantId: text("variant_id")
      .notNull()
      .references(() => itemVariant.id),
    itemNameSnapshot: text("item_name_snapshot").notNull(),
    unitSnapshot: text("unit_snapshot").notNull(),
    // qty_base_milli: integer, not null, greater than 0
    qtyBaseMilli: integer("qty_base_milli").notNull(),
    unitPricePaise: integer("unit_price_paise").notNull(),
    lineDiscountPaise: integer("line_discount_paise").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    // Spec 002 (migration 0022): added with ALTER TABLE ADD COLUMN, so the table holding every
    // saved line is not rebuilt; their value rules are the bill_line_new_values insert trigger.
    // The unit the user typed (null = the base unit) and the quantity in it
    enteredUom: text("entered_uom"),
    qtyEnteredMilli: integer("qty_entered_milli"),
    tintFormulaId: text("tint_formula_id").references(() => tintFormula.id),
    tintChargePaise: integer("tint_charge_paise"),
    // Base cost plus colorant cost (research D11)
    costPaise: integer("cost_paise"),
    // 0 for a tinted line
    isReturnable: integer("is_returnable").notNull().default(1),
    // Spec 020 (migration 0026): machine-tinted shade snapshot; rules in bill_line_machine_tint_values
    tintShadeId: text("tint_shade_id").references(() => tintShade.id),
    tintShadeBrand: text("tint_shade_brand"),
    tintShadeCode: text("tint_shade_code"),
    tintShadeName: text("tint_shade_name"),
    // Spec 003 (migration 0031): batch, MRP cap, manual price, bill discount share, approval, quote link
    batchId: text("batch_id").references(() => itemBatch.id),
    mrpCapPaise: integer("mrp_cap_paise"),
    isManualPrice: integer("is_manual_price").notNull().default(0),
    billDiscountSharePaise: integer("bill_discount_share_paise").notNull().default(0),
    approvalId: text("approval_id").references(() => approvalRequest.id),
    quotationLineId: text("quotation_line_id"),
  },
  (tableColumns) => [
    index("bill_line_bill_idx").on(tableColumns.billId),
    // Spec 002 T093 (OD-7): an item's history reads its bill lines through this index
    index("bill_line_variant_idx").on(tableColumns.variantId),
    // The formula-freeze triggers look up "is this formula on any bill line"
    index("bill_line_tint_formula_idx").on(tableColumns.tintFormulaId),
    index("bill_line_quote_line_idx").on(tableColumns.quotationLineId),
    check("bill_line_qty_pos", sql`${tableColumns.qtyBaseMilli} > 0`),
    check("bill_line_price_nonneg", sql`${tableColumns.unitPricePaise} >= 0`),
    check("bill_line_discount_nonneg", sql`${tableColumns.lineDiscountPaise} >= 0`),
    check(
      "bill_line_mrp_cap",
      sql`${tableColumns.mrpCapPaise} is null or ${tableColumns.unitPricePaise} <= ${tableColumns.mrpCapPaise}`,
    ),
    check("bill_line_manual_bool", sql`${tableColumns.isManualPrice} in (0, 1)`),
    check("bill_line_bill_disc_share_nonneg", sql`${tableColumns.billDiscountSharePaise} >= 0`),
  ],
);

// One row per bill in this release: how the customer paid, as a label only. Append-only.
export const billTender = sqliteTable(
  "bill_tender",
  {
    ...base,
    billId: text("bill_id")
      .notNull()
      .references(() => bill.id),
    // mode: a tender_mode code (cash, upi, card, unpaid), a lookup since spec 002 T019
    mode: text("mode").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    // status: a tender_status code; 'label' in this release (the app does not collect money)
    status: text("status").notNull(),
    approvalId: text("approval_id").references(() => approvalRequest.id),
    reference: text("reference"),
    tenderedPaise: integer("tendered_paise"),
  },
  (tableColumns) => [
    index("bill_tender_bill_idx").on(tableColumns.billId),
    index("bill_tender_status_idx").on(tableColumns.status),
    uniqueIndex("bill_tender_upi_ref_uq")
      .on(tableColumns.businessId, tableColumns.reference)
      .where(sql`${tableColumns.mode} = 'upi' and ${tableColumns.reference} is not null`),
    foreignKey({
      columns: [tableColumns.businessId, tableColumns.mode],
      foreignColumns: [tenderMode.businessId, tenderMode.code],
    }),
    foreignKey({
      columns: [tableColumns.businessId, tableColumns.status],
      foreignColumns: [tenderStatus.businessId, tenderStatus.code],
    }),
    check("bill_tender_amount_nonneg", sql`${tableColumns.amountPaise} >= 0`),
    check(
      "bill_tender_ref_len",
      sql`${tableColumns.reference} is null or length(${tableColumns.reference}) <= 40`,
    ),
    check(
      "bill_tender_tendered_cash",
      sql`${tableColumns.tenderedPaise} is null or (${tableColumns.mode} = 'cash' and ${tableColumns.tenderedPaise} >= ${tableColumns.amountPaise})`,
    ),
  ],
);

export const shopProfile = sqliteTable(
  "shop_profile",
  {
    ...base,
    name: text("name").notNull(), // required, up to 80
    address: text("address").notNull().default(""), // up to 200
    phone: text("phone").notNull().default(""), // up to 20
    seriesCode: text("series_code").notNull().default("C1"),
    numberTemplate: text("number_template").notNull().default("{series}/{fy}/{seq}"),
    footer: text("footer").notNull().default(""), // up to 200
    receiptWidth: text("receipt_width").notNull().default("80mm"),
    backupFolder: text("backup_folder").notNull().default(""),
    deviceId: text("device_id").notNull(),
    // The heading printed on every bill (FR-015a, research D23)
    docTitle: text("doc_title").notNull().default("Estimate"),
    // 1 = round the grand total to the nearest rupee (FR-010a, research D20)
    roundBillTotal: integer("round_bill_total").notNull().default(1),
    // The shop's named time zone for business dates (FR-019a, research D22)
    timeZone: text("time_zone").notNull().default("Asia/Kolkata"),
    // The screen's System, Light or Dark choice; null until first saved (spec 018 T035)
    theme: text("theme"),
    idleLockMinutes: integer("idle_lock_minutes").notNull().default(5),
    cashVarianceAlertPaise: integer("cash_variance_alert_paise").notNull().default(20000),
    denominationsPaise: text("denominations_paise")
      .notNull()
      .default("[50000,20000,10000,5000,2000,1000,500,200,100]"),
    managerDelegatedKinds: text("manager_delegated_kinds").notNull().default("[]"),
    upiVpa: text("upi_vpa"),
    upiPayeeName: text("upi_payee_name"),
    ageingBuckets: text("ageing_buckets").notNull().default("[30,60,90]"),
    homeStateCode: text("home_state_code").notNull().default("27"),
    quoteValidityDays: integer("quote_validity_days").notNull().default(7),
    gstRegistrationType: text("gst_registration_type").notNull().default("composition"),
  },
  (tableColumns) => [
    check("profile_ageing_buckets", sql`json_type(ageing_buckets)='array'`),
    check("profile_quote_validity_days", sql`quote_validity_days between 1 and 90`),
    check(
      "profile_gst_reg_type",
      sql`gst_registration_type in ('composition','regular','unregistered')`,
    ),
    check(
      "profile_idle_lock_minutes",
      sql`typeof(idle_lock_minutes)='integer' AND idle_lock_minutes BETWEEN 1 AND 60`,
    ),
    check(
      "profile_cash_variance_alert_paise",
      sql`typeof(cash_variance_alert_paise)='integer' AND cash_variance_alert_paise>=0`,
    ),
    check("profile_denominations_paise", sql`json_type(denominations_paise)='array'`),
    check("profile_manager_delegated_kinds", sql`json_type(manager_delegated_kinds)='array'`),
    check("shop_profile_name_len", sql`length(${tableColumns.name}) between 1 and 80`),
    check("shop_profile_address_len", sql`length(${tableColumns.address}) <= 200`),
    check("shop_profile_phone_len", sql`length(${tableColumns.phone}) <= 20`),
    check("shop_profile_footer_len", sql`length(${tableColumns.footer}) <= 200`),
    check("shop_profile_width", sql`${tableColumns.receiptWidth} in ('58mm','80mm','a4','a5')`),
    check(
      "shop_profile_doc_title_len",
      sql`length(trim(${tableColumns.docTitle})) between 1 and 30`,
    ),
    check("shop_profile_round_bool", sql`${tableColumns.roundBillTotal} in (0, 1)`),
    check("shop_profile_time_zone_len", sql`length(${tableColumns.timeZone}) between 1 and 64`),
    check(
      "shop_profile_theme",
      sql`${tableColumns.theme} is null or ${tableColumns.theme} in ('system','light','dark')`,
    ),
  ],
);

export const numberSeries = sqliteTable(
  "number_series",
  {
    ...base,
    counterCode: text("counter_code").notNull(),
    financialYear: text("financial_year").notNull(),
    docKind: text("doc_kind").notNull().default("bill"),
    // The bill number template last used with this series, for example {series}/{fy}/{seq}
    template: text("template").notNull(),
    lastSeq: integer("last_seq").notNull(),
  },
  (tableColumns) => [
    foreignKey({
      columns: [tableColumns.businessId, tableColumns.docKind],
      foreignColumns: [docKind.businessId, docKind.code],
    }),
    uniqueIndex("number_series_uq").on(
      tableColumns.shopId,
      tableColumns.counterCode,
      tableColumns.financialYear,
      tableColumns.docKind,
    ),
  ],
);

// Bill numbers that a restore lost: numbers seq_from to seq_to of a series were printed but are not in the
// restored database, so they will never be issued again (FR-013b, EC-19, research D21). Append-only.
export const billNumberGap = sqliteTable(
  "bill_number_gap",
  {
    ...base,
    numberSeriesId: text("number_series_id")
      .notNull()
      .references(() => numberSeries.id),
    seqFrom: integer("seq_from").notNull(),
    seqTo: integer("seq_to").notNull(),
    // reason: 'lost_in_restore' in this release
    reason: text("reason").notNull(),
    // is_estimated: 1 when the owner could not say and the block of 100 was assumed (research D21),
    // 0 when they confirmed the last bill number; an audit must be able to tell the two apart
    isEstimated: integer("is_estimated").notNull(),
    recordedAt: integer("recorded_at").notNull(),
  },
  (tableColumns) => [
    index("bill_number_gap_series_idx").on(tableColumns.numberSeriesId, tableColumns.seqFrom),
    check(
      "bill_number_gap_range",
      sql`${tableColumns.seqFrom} >= 1 and ${tableColumns.seqTo} >= ${tableColumns.seqFrom}`,
    ),
    check(
      "bill_number_gap_reason",
      sql`${tableColumns.reason} in ('lost_in_restore','device_crash')`,
    ),
    check("bill_number_gap_estimated_bool", sql`${tableColumns.isEstimated} in (0, 1)`),
  ],
);

export const draftBill = sqliteTable("draft_bill", {
  ...base,
  payload: text("payload").notNull(), // JSON; not a financial record
});

export const backupLog = sqliteTable(
  "backup_log",
  {
    ...base,
    path: text("path").notNull(),
    startedAt: text("started_at").notNull(),
    finishedAt: text("finished_at"),
    status: text("status").notNull(),
    error: text("error"),
  },
  (tableColumns) => [check("backup_log_status", sql`${tableColumns.status} in ('ok','failed')`)],
);

export * from "./controlSchema";
export * from "./auditSchema";
export * from "./cashSchema";
export * from "./partySchema";
export * from "./khataSchema";
export * from "./billingSchema";
