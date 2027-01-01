import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, check, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { base } from "./schemaBase";
import { appUser } from "./controlSchema";

export const cashSession = sqliteTable(
  "cash_session",
  {
    ...base,
    counterCode: text("counter_code").notNull(),
    businessDate: text("business_date").notNull(),
    sessionNo: integer("session_no").notNull(),
    status: text("status").notNull().default("open"),
    openingFloatPaise: integer("opening_float_paise").notNull(),
    openedBy: text("opened_by")
      .notNull()
      .references(() => appUser.id),
    openedAt: integer("opened_at").notNull(),
    expectedPaise: integer("expected_paise"),
    countedPaise: integer("counted_paise"),
    variancePaise: integer("variance_paise"),
    varianceReason: text("variance_reason"),
    closedBy: text("closed_by").references(() => appUser.id),
    closedAt: integer("closed_at"),
  },
  (columns) => [
    uniqueIndex("cash_shift").on(
      columns.shopId,
      columns.counterCode,
      columns.businessDate,
      columns.sessionNo,
    ),
    uniqueIndex("cash_active")
      .on(columns.shopId, columns.counterCode)
      .where(sql`status in ('open','counting')`),
    check(
      "cash_open",
      sql`typeof(session_no)='integer' and session_no>0 and typeof(opening_float_paise)='integer' and opening_float_paise>=0 and status in ('open','counting','closed')`,
    ),
    check(
      "cash_close",
      sql`status<>'closed' or (typeof(expected_paise)='integer' and typeof(counted_paise)='integer' and counted_paise>=0 and variance_paise is not null and variance_paise=counted_paise-expected_paise and closed_by is not null and closed_at is not null and closed_at>=opened_at)`,
    ),
    check(
      "cash_reason",
      sql`variance_paise is null or variance_paise=0 or length(trim(coalesce(variance_reason,'')))>0`,
    ),
  ],
);
export const cashEntryKind = sqliteTable(
  "cash_entry_kind",
  {
    ...base,
    code: text("code").notNull().unique(),
    sign: integer("sign").notNull(),
    requiresNote: integer("requires_note").notNull(),
  },
  () => [check("cash_kind", sql`sign in (-1,1) and requires_note in (0,1)`)],
);
export const cashEntry = sqliteTable(
  "cash_entry",
  {
    ...base,
    sessionId: text("session_id")
      .notNull()
      .references(() => cashSession.id),
    kind: text("kind")
      .notNull()
      .references(() => cashEntryKind.code),
    amountPaise: integer("amount_paise").notNull(),
    docType: text("doc_type"),
    docId: text("doc_id"),
    note: text("note"),
    userId: text("user_id")
      .notNull()
      .references(() => appUser.id),
    occurredAt: integer("occurred_at").notNull(),
  },
  (columns) => [
    index("cash_session_entries").on(columns.sessionId),
    check("cash_amount", sql`typeof(amount_paise)='integer'`),
  ],
);
export const cashCount = sqliteTable(
  "cash_count",
  {
    ...base,
    sessionId: text("session_id")
      .notNull()
      .unique()
      .references(() => cashSession.id),
    denominationsJson: text("denominations_json").notNull(),
    totalPaise: integer("total_paise").notNull(),
  },
  () => [
    check(
      "cash_total",
      sql`typeof(total_paise)='integer' and total_paise>=0 and json_type(denominations_json)='object'`,
    ),
  ],
);
