import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, check, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { base } from "./schemaBase";
import { appUser, device } from "./controlSchema";

export const approvalRequest = sqliteTable(
  "approval_request",
  {
    ...base,
    kind: text("kind").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id").notNull(),
    subjectFingerprint: text("subject_fingerprint").notNull(),
    amountPaise: integer("amount_paise"),
    detailJson: text("detail_json").notNull(),
    requestedBy: text("requested_by")
      .notNull()
      .references(() => appUser.id),
    deviceId: text("device_id")
      .notNull()
      .references(() => device.id),
    requestedAt: integer("requested_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
    status: text("status").notNull().default("requested"),
    decidedBy: text("decided_by").references(() => appUser.id),
    decidedAt: integer("decided_at"),
    decisionMode: text("decision_mode"),
    reason: text("reason"),
    consumedByType: text("consumed_by_type"),
    consumedById: text("consumed_by_id"),
    consumedAt: integer("consumed_at"),
  },
  (columns) => [
    index("approval_expiry").on(columns.status, columns.expiresAt),
    index("approval_subject").on(columns.subjectType, columns.subjectId),
    check(
      "approval_kind",
      sql`kind in ('below_cost','over_discount','over_credit','cancel','return_without_bill','tinted_return','stock_adjust_over_threshold','edit_after_save')`,
    ),
    check(
      "approval_details",
      sql`json_valid(detail_json) and (amount_paise is null or typeof(amount_paise)='integer') and expires_at=requested_at+120000`,
    ),
    check(
      "approval_status",
      sql`status in ('requested','approved','rejected','expired','consumed') and (status<>'rejected' or length(trim(coalesce(reason,'')))>0)`,
    ),
    check(
      "approval_decision",
      sql`(decided_by is null and decision_mode is null and decided_at is null and status in ('requested','expired')) or (decided_by is not null and decided_by<>requested_by and decision_mode is not null and decision_mode in ('pin','remote') and decided_at is not null and decided_at>=requested_at and decided_at<expires_at and status<>'requested')`,
    ),
    check(
      "approval_consumption",
      sql`(status='consumed' and consumed_by_type is not null and consumed_by_id is not null and consumed_at is not null and consumed_at>=decided_at and consumed_at<expires_at) or (status<>'consumed' and consumed_at is null and consumed_by_type is null and consumed_by_id is null)`,
    ),
  ],
);
export const auditLog = sqliteTable(
  "audit_log",
  {
    ...base,
    seq: integer("seq").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    userId: text("user_id").references(() => appUser.id),
    deviceId: text("device_id")
      .notNull()
      .references(() => device.id),
    deviceTime: integer("device_time").notNull(),
    serverTime: integer("server_time"),
    beforeJson: text("before_json"),
    afterJson: text("after_json"),
    reason: text("reason"),
    prevHash: text("prev_hash").notNull(),
    rowHash: text("row_hash").notNull(),
  },
  (columns) => [
    uniqueIndex("audit_chain").on(columns.deviceId, columns.seq),
    index("audit_entity").on(columns.entityType, columns.entityId),
    index("audit_action").on(columns.action, columns.deviceTime),
    check(
      "audit_values",
      sql`typeof(seq)='integer' and seq>0 and (user_id is not null or action='pin.failed') and (reason is null or length(reason)<=200)`,
    ),
    check(
      "audit_hash",
      sql`length(prev_hash)=64 and length(row_hash)=64 and (prev_hash||row_hash) not glob '*[^0-9a-f]*'`,
    ),
  ],
);
export const problemReport = sqliteTable(
  "problem_report",
  {
    ...base,
    screen: text("screen").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => appUser.id),
    text: text("text").notNull(),
    photoPath: text("photo_path"),
    voicePath: text("voice_path"),
    status: text("status").notNull().default("new"),
  },
  () => [check("problem_values", sql`length(text)<=1000 and status in ('new','seen','done')`)],
);
