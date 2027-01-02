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
import { appUser } from "./controlSchema";
import { itemVariant } from "./itemSchema";
import { base } from "./schemaBase";
import { priceTier } from "./variantDetailSchema";

/** Feature 004 party master, phones, party-specific prices, and append-only consent records. */
export const party = sqliteTable(
  "party",
  {
    ...base,
    partyType: text("party_type").notNull(),
    name: text("name").notNull(),
    address: text("address"),
    area: text("area"),
    pinCode: text("pin_code"),
    gstin: text("gstin"),
    priceTierId: text("price_tier_id")
      .notNull()
      .references(() => priceTier.id),
    creditLimitPaise: integer("credit_limit_paise"),
    creditDays: integer("credit_days"),
    referredByPartyId: text("referred_by_party_id"),
    notes: text("notes"),
    isActive: integer("is_active").notNull().default(1),
  },
  (tableColumns) => [
    foreignKey({
      columns: [tableColumns.referredByPartyId],
      foreignColumns: [tableColumns.id],
    }),
    index("party_name_nocase_idx").on(
      tableColumns.businessId,
      sql`${tableColumns.name} COLLATE NOCASE`,
    ),
    index("party_type_active_idx").on(tableColumns.partyType, tableColumns.isActive),
    check(
      "party_type_enum",
      sql`${tableColumns.partyType} in ('customer','contractor','dealer','distributor','staff')`,
    ),
    check(
      "party_name_len",
      sql`length(${tableColumns.name}) between 1 and 80 and ${tableColumns.name} = trim(${tableColumns.name})`,
    ),
    check(
      "party_address_len",
      sql`${tableColumns.address} is null or length(${tableColumns.address}) <= 200`,
    ),
    check(
      "party_area_len",
      sql`${tableColumns.area} is null or length(${tableColumns.area}) <= 60`,
    ),
    check(
      "party_pin_code_digits",
      sql`${tableColumns.pinCode} is null or (length(${tableColumns.pinCode}) = 6 and ${tableColumns.pinCode} not glob '*[^0-9]*')`,
    ),
    check(
      "party_gstin_shape",
      sql`${tableColumns.gstin} is null or (length(${tableColumns.gstin}) = 15 and ${tableColumns.gstin} = upper(${tableColumns.gstin}))`,
    ),
    check(
      "party_credit_limit_nonneg",
      sql`${tableColumns.creditLimitPaise} is null or ${tableColumns.creditLimitPaise} >= 0`,
    ),
    check(
      "party_credit_days_range",
      sql`${tableColumns.creditDays} is null or ${tableColumns.creditDays} between 0 and 365`,
    ),
    check(
      "party_referrer_not_self",
      sql`${tableColumns.referredByPartyId} is null or ${tableColumns.referredByPartyId} <> ${tableColumns.id}`,
    ),
    check(
      "party_notes_len",
      sql`${tableColumns.notes} is null or length(${tableColumns.notes}) <= 500`,
    ),
    check("party_active_bool", sql`${tableColumns.isActive} in (0, 1)`),
  ],
);

export const partyPhone = sqliteTable(
  "party_phone",
  {
    ...base,
    partyId: text("party_id")
      .notNull()
      .references(() => party.id),
    phone: text("phone").notNull(),
    isPrimary: integer("is_primary").notNull().default(0),
  },
  (tableColumns) => [
    uniqueIndex("party_phone_party_phone_uq").on(tableColumns.partyId, tableColumns.phone),
    uniqueIndex("party_phone_primary_uq")
      .on(tableColumns.partyId)
      .where(sql`${tableColumns.isPrimary} = 1`),
    index("party_phone_phone_idx").on(tableColumns.phone),
    check(
      "party_phone_digits",
      sql`length(${tableColumns.phone}) = 10 and ${tableColumns.phone} not glob '*[^0-9]*'`,
    ),
    check("party_phone_primary_bool", sql`${tableColumns.isPrimary} in (0, 1)`),
  ],
);

export const partyPrice = sqliteTable(
  "party_price",
  {
    ...base,
    partyId: text("party_id")
      .notNull()
      .references(() => party.id),
    variantId: text("variant_id")
      .notNull()
      .references(() => itemVariant.id),
    pricePaise: integer("price_paise").notNull(),
  },
  (tableColumns) => [
    uniqueIndex("party_price_party_variant_uq").on(tableColumns.partyId, tableColumns.variantId),
    check("party_price_nonneg", sql`${tableColumns.pricePaise} >= 0`),
  ],
);

/** Append-only by trigger (migration 0030). Latest row per (party_id, purpose) is current state. */
export const consentRecord = sqliteTable(
  "consent_record",
  {
    ...base,
    partyId: text("party_id")
      .notNull()
      .references(() => party.id),
    purpose: text("purpose").notNull(),
    granted: integer("granted").notNull(),
    recordedAt: integer("recorded_at").notNull(),
    source: text("source").notNull(),
    noticeVersion: text("notice_version"),
    userId: text("user_id").references(() => appUser.id),
  },
  (tableColumns) => [
    index("consent_record_party_purpose_idx").on(
      tableColumns.partyId,
      tableColumns.purpose,
      tableColumns.recordedAt,
    ),
    check(
      "consent_record_purpose_enum",
      sql`${tableColumns.purpose} in ('transactional','marketing')`,
    ),
    check("consent_record_granted_bool", sql`${tableColumns.granted} in (0, 1)`),
    check(
      "consent_record_source_enum",
      sql`${tableColumns.source} in ('counter','import','party_page')`,
    ),
  ],
);
