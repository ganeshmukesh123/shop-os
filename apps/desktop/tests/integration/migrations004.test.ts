import { openDatabase } from "../../src/main/db/connection";
import { newId, nowMs } from "../../src/main/db/ids";
import { migrationsFolderUpTo } from "../helpers/migrationsUpTo";
import { createTestDb, MIGRATIONS } from "../helpers/testDb";
import { createDatabaseFileAtMigration0004WithOneBill } from "../helpers/upgradeFixture";

/**
 * Feature 004 T013 (migration 0030):
 * - Migrates a database shaped like 001 + 002 + 005 cleanly
 * - Existing bill series keep counters/sequences and are tagged doc_kind = 'bill'
 * - Bill and receipt series can share (shop_id, counter_code, financial_year), duplicate same kind fails
 * - Append-only triggers reject UPDATE and DELETE on party_ledger_entry, ledger_allocation, payment,
 *   consent_record, and reminder_log
 * - Ledger sign trigger enforces ledger_entry_type.sign; allocation bounds trigger enforces same party & bounds
 */
const MIGRATIONS_BEFORE_0030 = 30; // 0000 through 0029

describe("feature 004 migrations (T013)", () => {
  it("preserves existing bill number_series tagged as 'bill' and allows parallel receipt series", () => {
    const databasePath = createDatabaseFileAtMigration0004WithOneBill();
    const before = openDatabase(databasePath, {
      migrationsFolder: migrationsFolderUpTo(MIGRATIONS_BEFORE_0030),
    });
    const seriesBefore = before.sqlite
      .prepare(
        "select id, shop_id, business_id, counter_code, financial_year, last_seq from number_series",
      )
      .all() as Array<{
      id: string;
      shop_id: string;
      business_id: string;
      counter_code: string;
      financial_year: string;
      last_seq: number;
    }>;
    before.sqlite.close();

    const upgraded = openDatabase(databasePath, { migrationsFolder: MIGRATIONS });
    try {
      expect(upgraded.sqlite.pragma("foreign_key_check")).toEqual([]);
      expect(seriesBefore.length).toBeGreaterThan(0);

      const seriesAfter = upgraded.sqlite
        .prepare("select id, counter_code, financial_year, doc_kind, last_seq from number_series")
        .all() as Array<{
        id: string;
        counter_code: string;
        financial_year: string;
        doc_kind: string;
        last_seq: number;
      }>;
      expect(seriesAfter).toEqual(
        seriesBefore.map((row) => ({
          id: row.id,
          counter_code: row.counter_code,
          financial_year: row.financial_year,
          doc_kind: "bill",
          last_seq: row.last_seq,
        })),
      );

      // Receipt series shares the same shop/counter/FY cleanly.
      const existing = seriesBefore[0]!;
      const now = nowMs();
      upgraded.sqlite
        .prepare(
          "insert into number_series (id, business_id, shop_id, created_at, updated_at, counter_code, financial_year, doc_kind, template, last_seq) values (?, ?, ?, ?, ?, ?, ?, 'receipt', 'RC{series}/{fy}/{seq}', 1)",
        )
        .run(
          newId(),
          existing.business_id,
          existing.shop_id,
          now,
          now,
          existing.counter_code,
          existing.financial_year,
        );

      // Duplicate key for the same doc_kind fails.
      expect(() =>
        upgraded.sqlite
          .prepare(
            "insert into number_series (id, business_id, shop_id, created_at, updated_at, counter_code, financial_year, doc_kind, template, last_seq) values (?, ?, ?, ?, ?, ?, ?, 'receipt', 'RC{series}/{fy}/{seq}', 2)",
          )
          .run(
            newId(),
            existing.business_id,
            existing.shop_id,
            now,
            now,
            existing.counter_code,
            existing.financial_year,
          ),
      ).toThrow(/UNIQUE/);
    } finally {
      upgraded.sqlite.close();
    }
  });

  it("enforces append-only triggers, entry sign rules, and allocation bounds", () => {
    const { sqlite, ctx } = createTestDb();
    try {
      const now = nowMs();
      const tier = sqlite
        .prepare("select id from price_tier where is_default = 1 limit 1")
        .get() as { id: string };
      const partyA = newId();
      const partyB = newId();
      for (const [partyId, name] of [
        [partyA, "Ramesh Hardware"],
        [partyB, "Suresh Builders"],
      ] as const) {
        sqlite
          .prepare(
            "insert into party (id, business_id, shop_id, created_at, updated_at, party_type, name, price_tier_id) values (?, ?, ?, ?, ?, 'customer', ?, ?)",
          )
          .run(partyId, ctx.businessId, ctx.shopId, now, now, name, tier.id);
      }

      // Sign trigger rejects negative bill_credit and positive payment.
      expect(() =>
        sqlite
          .prepare(
            "insert into party_ledger_entry (id, business_id, shop_id, created_at, updated_at, party_id, entry_type, amount_paise, business_date, device_id, occurred_at) values (?, ?, ?, ?, ?, ?, 'bill_credit', -500, '2027-01-02', ?, ?)",
          )
          .run(newId(), ctx.businessId, ctx.shopId, now, now, partyA, ctx.deviceId, now),
      ).toThrow(/positive/);

      expect(() =>
        sqlite
          .prepare(
            "insert into party_ledger_entry (id, business_id, shop_id, created_at, updated_at, party_id, entry_type, amount_paise, business_date, device_id, occurred_at) values (?, ?, ?, ?, ?, ?, 'payment', 500, '2027-01-02', ?, ?)",
          )
          .run(newId(), ctx.businessId, ctx.shopId, now, now, partyA, ctx.deviceId, now),
      ).toThrow(/negative/);

      // Insert valid entries + allocation + payment + consent + reminder_log.
      const billEntryA = newId();
      const billEntryB = newId();
      const payEntryA = newId();
      sqlite
        .prepare(
          "insert into party_ledger_entry (id, business_id, shop_id, created_at, updated_at, party_id, entry_type, amount_paise, business_date, device_id, occurred_at) values (?, ?, ?, ?, ?, ?, 'bill_credit', 10000, '2027-01-02', ?, ?)",
        )
        .run(billEntryA, ctx.businessId, ctx.shopId, now, now, partyA, ctx.deviceId, now);
      sqlite
        .prepare(
          "insert into party_ledger_entry (id, business_id, shop_id, created_at, updated_at, party_id, entry_type, amount_paise, business_date, device_id, occurred_at) values (?, ?, ?, ?, ?, ?, 'bill_credit', 10000, '2027-01-02', ?, ?)",
        )
        .run(billEntryB, ctx.businessId, ctx.shopId, now, now, partyB, ctx.deviceId, now);
      sqlite
        .prepare(
          "insert into party_ledger_entry (id, business_id, shop_id, created_at, updated_at, party_id, entry_type, amount_paise, business_date, device_id, occurred_at) values (?, ?, ?, ?, ?, ?, 'payment', -6000, '2027-01-02', ?, ?)",
        )
        .run(payEntryA, ctx.businessId, ctx.shopId, now, now, partyA, ctx.deviceId, now);

      // Cross-party allocation rejected.
      expect(() =>
        sqlite
          .prepare(
            "insert into ledger_allocation (id, business_id, shop_id, created_at, updated_at, settling_entry_id, settled_entry_id, amount_paise) values (?, ?, ?, ?, ?, ?, ?, 1000)",
          )
          .run(newId(), ctx.businessId, ctx.shopId, now, now, payEntryA, billEntryB),
      ).toThrow(/same party/);

      // Over-allocation above settling entry amount rejected.
      expect(() =>
        sqlite
          .prepare(
            "insert into ledger_allocation (id, business_id, shop_id, created_at, updated_at, settling_entry_id, settled_entry_id, amount_paise) values (?, ?, ?, ?, ?, ?, ?, 7000)",
          )
          .run(newId(), ctx.businessId, ctx.shopId, now, now, payEntryA, billEntryA),
      ).toThrow(/bounds/);

      const allocId = newId();
      sqlite
        .prepare(
          "insert into ledger_allocation (id, business_id, shop_id, created_at, updated_at, settling_entry_id, settled_entry_id, amount_paise) values (?, ?, ?, ?, ?, ?, ?, 6000)",
        )
        .run(allocId, ctx.businessId, ctx.shopId, now, now, payEntryA, billEntryA);

      const receiptSeriesId = newId();
      sqlite
        .prepare(
          "insert into number_series (id, business_id, shop_id, created_at, updated_at, counter_code, financial_year, doc_kind, template, last_seq) values (?, ?, ?, ?, ?, 'C1', '26-27', 'receipt', 'RC{series}/{fy}/{seq}', 1)",
        )
        .run(receiptSeriesId, ctx.businessId, ctx.shopId, now, now);

      const paymentId = newId();
      sqlite
        .prepare(
          "insert into payment (id, business_id, shop_id, created_at, updated_at, client_payment_id, direction, party_id, mode, amount_paise, receipt_no, number_series_id, seq, business_date, received_at, device_id) values (?, ?, ?, ?, ?, ?, 'in', ?, 'cash', 6000, 'RCC1/26-27/00001', ?, 1, '2027-01-02', ?, ?)",
        )
        .run(
          paymentId,
          ctx.businessId,
          ctx.shopId,
          now,
          now,
          newId(),
          partyA,
          receiptSeriesId,
          now,
          ctx.deviceId,
        );

      const consentId = newId();
      sqlite
        .prepare(
          "insert into consent_record (id, business_id, shop_id, created_at, updated_at, party_id, purpose, granted, recorded_at, source) values (?, ?, ?, ?, ?, ?, 'transactional', 1, ?, 'counter')",
        )
        .run(consentId, ctx.businessId, ctx.shopId, now, now, partyA, now);

      const reminderId = newId();
      sqlite
        .prepare(
          "insert into reminder_log (id, business_id, shop_id, created_at, updated_at, party_id, kind, template_code, language, channel, phone, amount_paise, prepared_at) values (?, ?, ?, ?, ?, ?, 'reminder', 'reminder_en', 'en', 'whatsapp_link', '9876543210', 4000, ?)",
        )
        .run(reminderId, ctx.businessId, ctx.shopId, now, now, partyA, now);

      // Append-only triggers reject UPDATE and DELETE on all five tables.
      for (const [table, column, value] of [
        ["party_ledger_entry", "note", "'x'"],
        ["ledger_allocation", "amount_paise", "1"],
        ["payment", "amount_paise", "1"],
        ["consent_record", "granted", "0"],
        ["reminder_log", "phone", "'0000000000'"],
      ] as const) {
        expect(() => sqlite.prepare(`update ${table} set ${column} = ${value}`).run()).toThrow(
          /append-only/,
        );
        expect(() => sqlite.prepare(`delete from ${table}`).run()).toThrow(/append-only/);
      }
    } finally {
      sqlite.close();
    }
  });
});
