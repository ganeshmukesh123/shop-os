import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, check, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { base } from "./schemaBase";

const limits = () => ({
  discountLimitBp: integer("discount_limit_bp"),
  discountLimitPaise: integer("discount_limit_paise"),
});
const validLimits = sql`(discount_limit_bp is null or (typeof(discount_limit_bp)='integer' and discount_limit_bp between 0 and 10000)) and (discount_limit_paise is null or (typeof(discount_limit_paise)='integer' and discount_limit_paise>=0))`;
export const appRole = sqliteTable(
  "app_role",
  { ...base, code: text("code").notNull(), label: text("label").notNull(), ...limits() },
  (columns) => [
    uniqueIndex("role_shop_code").on(columns.shopId, columns.code),
    check("role_code", sql`code in ('owner','manager','counter','godown','accountant')`),
    check("role_limits", validLimits),
  ],
);
export const rolePermission = sqliteTable(
  "role_permission",
  {
    ...base,
    roleId: text("role_id")
      .notNull()
      .references(() => appRole.id),
    permission: text("permission").notNull(),
    mode: text("mode").notNull(),
    thresholdPaise: integer("threshold_paise"),
  },
  (columns) => [
    uniqueIndex("role_permission_key").on(columns.roleId, columns.permission),
    check("permission_mode", sql`mode in ('allow','request','deny')`),
    check(
      "permission_threshold",
      sql`threshold_paise is null or (typeof(threshold_paise)='integer' and threshold_paise>=0)`,
    ),
  ],
);
export const appUser = sqliteTable(
  "app_user",
  {
    ...base,
    name: text("name").notNull(),
    roleId: text("role_id")
      .notNull()
      .references(() => appRole.id),
    pinHash: text("pin_hash").notNull(),
    isActive: integer("is_active").notNull().default(1),
    failedPinCount: integer("failed_pin_count").notNull().default(0),
    lockedUntil: integer("locked_until"),
    ...limits(),
  },
  (columns) => [
    index("user_role").on(columns.roleId),
    check("user_name", sql`length(trim(name)) between 1 and 60`),
    check("user_limits", validLimits),
    check(
      "user_state",
      sql`is_active in (0,1) and typeof(failed_pin_count)='integer' and failed_pin_count>=0 and length(pin_hash)>0`,
    ),
  ],
);
export const ownerRecovery = sqliteTable(
  "owner_recovery",
  {
    ...base,
    userId: text("user_id")
      .notNull()
      .references(() => appUser.id),
    codeHash: text("code_hash").notNull(),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: integer("locked_until"),
    usedAt: integer("used_at"),
  },
  (columns) => [
    check("recovery_hash", sql`length(trim(code_hash))>0`),
    uniqueIndex("unused_recovery")
      .on(columns.userId)
      .where(sql`used_at is null`),
  ],
);
export const device = sqliteTable(
  "device",
  {
    ...base,
    kind: text("kind").notNull().default("desktop"),
    counterCode: text("counter_code").notNull(),
    label: text("label").notNull(),
    revokedAt: integer("revoked_at"),
  },
  () => [check("desktop_device", sql`kind='desktop'`)],
);
