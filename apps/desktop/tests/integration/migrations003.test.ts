import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openDatabase } from "../../src/main/db/connection";
import { migrationsFolderUpTo } from "../helpers/migrationsUpTo";
import { createTestDb, MIGRATIONS } from "../helpers/testDb";
import { createDatabaseFileAtMigration0004WithOneBill } from "../helpers/upgradeFixture";

describe("Feature 003 migrations (T014-T019)", () => {
  it("upgrades an existing 001/002/004 database cleanly, backfills bill_discount_share_paise, seeds lookups & Defective, and allows version 2 with same seq", () => {
    const dbPath = createDatabaseFileAtMigration0004WithOneBill();
    try {
      // Upgrade through 0030 first, then add a 3-line discounted bill before 0031 runs.
      const before = openDatabase(dbPath, { migrationsFolder: migrationsFolderUpTo(30) });
      const profile = before.sqlite
        .prepare("select business_id, shop_id, device_id from shop_profile limit 1")
        .get() as { business_id: string; shop_id: string; device_id: string };
      const series = before.sqlite.prepare("select id from number_series limit 1").get() as {
        id: string;
      };
      const variant = before.sqlite.prepare("select id from item_variant limit 1").get() as {
        id: string;
      };
      const now = Date.now();

      before.sqlite
        .prepare(
          `INSERT INTO bill (
             id, business_id, shop_id, created_at, updated_at, device_id, counter_code, bill_no,
             financial_year, number_series_id, seq, billed_at, business_date, subtotal_paise,
             bill_discount_paise, round_off_paise, total_paise, doc_title, time_zone, status
           ) VALUES ('disc-bill-1', ?, ?, ?, ?, ?, 'C1', 'C1/26-27/000099', '26-27', ?, 99, ?, '2026-05-01', 99999, 10000, 0, 89999, 'Estimate', 'Asia/Kolkata', 'posted')`,
        )
        .run(profile.business_id, profile.shop_id, now, now, profile.device_id, series.id, now);

      for (let lineNo = 1; lineNo <= 3; lineNo += 1) {
        before.sqlite
          .prepare(
            `INSERT INTO bill_line (
               id, business_id, shop_id, created_at, updated_at, bill_id, line_no, variant_id,
               item_name_snapshot, unit_snapshot, qty_base_milli, unit_price_paise, line_discount_paise, amount_paise
             ) VALUES (?, ?, ?, ?, ?, 'disc-bill-1', ?, ?, 'Paint', 'pcs', 1000, 33333, 0, 33333)`,
          )
          .run(
            `disc-line-${lineNo}`,
            profile.business_id,
            profile.shop_id,
            now,
            now,
            lineNo,
            variant.id,
          );
      }
      before.sqlite.close();

      // Run migration 0031.
      const after = openDatabase(dbPath, { migrationsFolder: MIGRATIONS });
      try {
        expect(after.sqlite.pragma("foreign_key_check")).toEqual([]);

        // Existing bill gets version_no = 1 and Retail price_tier_id.
        const billRow = after.sqlite
          .prepare(
            "select version_no, previous_version_id, price_tier_id from bill where id = 'disc-bill-1'",
          )
          .get() as {
          version_no: number;
          previous_version_id: string | null;
          price_tier_id: string | null;
        };
        expect(billRow.version_no).toBe(1);
        expect(billRow.previous_version_id).toBeNull();
        expect(billRow.price_tier_id).toBeTruthy();

        // Backfilled bill_discount_share_paise sums to exact 10,000 paise across the 3 equal lines.
        const shares = after.sqlite
          .prepare(
            "select bill_discount_share_paise from bill_line where bill_id = 'disc-bill-1' order by line_no",
          )
          .pluck()
          .all() as number[];
        expect(shares).toEqual([3333, 3333, 3334]);
        expect(shares.reduce((sum, val) => sum + val, 0)).toBe(10000);

        // Version 2 with the exact same bill_no and seq inserts cleanly (T014).
        after.sqlite
          .prepare(
            `INSERT INTO bill (
               id, business_id, shop_id, created_at, updated_at, device_id, counter_code, bill_no,
               financial_year, number_series_id, seq, billed_at, business_date, subtotal_paise,
               bill_discount_paise, round_off_paise, total_paise, doc_title, time_zone, status,
               version_no, previous_version_id, edit_reason, price_tier_id, place_of_supply_state
             ) VALUES ('disc-bill-2', ?, ?, ?, ?, ?, 'C1', 'C1/26-27/000099', '26-27', ?, 99, ?, '2026-05-01', 99999, 10000, 0, 89999, 'Estimate', 'Asia/Kolkata', 'posted', 2, 'disc-bill-1', 'Quantity corrected', ?, '27')`,
          )
          .run(
            profile.business_id,
            profile.shop_id,
            now + 1000,
            now + 1000,
            profile.device_id,
            series.id,
            now + 1000,
            billRow.price_tier_id,
          );

        // Seeded lookups and Defective location exist.
        const statuses = after.sqlite
          .prepare("select code from tender_status order by code")
          .pluck()
          .all();
        expect(statuses).toEqual(["label", "pending_confirmation", "settled"]);
        const docKinds = after.sqlite
          .prepare("select code from doc_kind order by code")
          .pluck()
          .all();
        expect(docKinds).toEqual(["bill", "credit_note", "quotation", "receipt", "return"]);
        const defective = after.sqlite
          .prepare("select name from location where kind = 'defective'")
          .get();
        expect(defective).toEqual({ name: "Defective" });
      } finally {
        after.sqlite.close();
      }
    } finally {
      fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    }
  });

  it("enforces append-only triggers on all Feature 003 financial tables", () => {
    const testDb = createTestDb();
    try {
      const { businessId, shopId } = testDb.ctx;
      const now = Date.now();
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-m003-"));
      fs.rmSync(tmpDir, { recursive: true, force: true });

      testDb.sqlite
        .prepare(
          `INSERT INTO upi_reference (id, business_id, shop_id, created_at, updated_at, reference, source_kind, source_id)
           VALUES ('ur-1', ?, ?, ?, ?, 'UTR-001', 'bill_tender', 't-1')`,
        )
        .run(businessId, shopId, now, now);

      expect(() =>
        testDb.sqlite.exec(`UPDATE upi_reference SET reference = 'UTR-002' WHERE id = 'ur-1'`),
      ).toThrow(/append-only/);
      expect(() => testDb.sqlite.exec(`DELETE FROM upi_reference WHERE id = 'ur-1'`)).toThrow(
        /append-only/,
      );

      // Duplicate UPI reference rejected by UNIQUE(business_id, reference).
      expect(() =>
        testDb.sqlite
          .prepare(
            `INSERT INTO upi_reference (id, business_id, shop_id, created_at, updated_at, reference, source_kind, source_id)
             VALUES ('ur-2', ?, ?, ?, ?, 'UTR-001', 'tender_resolution', 't-2')`,
          )
          .run(businessId, shopId, now, now),
      ).toThrow(/UNIQUE/);

      // Verify append-only trigger names exist for all 7 new financial tables.
      const triggers = testDb.sqlite
        .prepare("select name from sqlite_master where type = 'trigger' order by name")
        .pluck()
        .all() as string[];
      for (const table of [
        "tender_resolution",
        "upi_reference",
        "sales_return",
        "sales_return_line",
        "credit_note",
        "quotation",
        "quotation_line",
      ]) {
        expect(triggers).toContain(`${table}_no_update`);
        expect(triggers).toContain(`${table}_no_delete`);
      }
      expect(triggers).toContain("bill_only_cancel_update");
      expect(triggers).toContain("bill_no_delete");
      expect(triggers).toContain("bill_line_no_update");
      expect(triggers).toContain("bill_tender_no_update");
      expect(triggers).toContain("bill_number_gap_no_update");
    } finally {
      testDb.sqlite.close();
    }
  });
});
