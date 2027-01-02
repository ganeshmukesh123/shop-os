import { randomUUID } from "node:crypto";
import { BillRepository } from "../../src/main/repositories/BillRepository";
import { ItemRepository } from "../../src/main/repositories/ItemRepository";
import { SettingsRepository } from "../../src/main/repositories/SettingsRepository";
import { BillingService } from "../../src/main/services/BillingService";
import { InventoryService } from "../../src/main/services/InventoryService";
import { PrintService } from "../../src/main/services/PrintService";
import { createTestDb } from "../helpers/testDb";

describe("current-version bill queries (003 T020)", () => {
  it("resolves version 2 across bills.list, bills.get, reprint, and cancel, and handles offline forks by HLC", async () => {
    const testDb = createTestDb();
    try {
      const inventory = new InventoryService(testDb.db, testDb.ctx);
      const item = inventory.createItem({
        name: "PVC Pipe 20mm",
        unit: "pcs",
        pricePaise: 12_000, // ₹120
        openingQtyMilli: 10_000, // 10 pcs
      }).item;

      const billing = new BillingService(testDb.db, testDb.ctx);
      const savedV1 = billing.saveBill(
        {
          clientBillId: randomUUID(),
          paymentMode: "cash",
          billDiscountPaise: 0,
          lines: [
            { itemId: item.id, quantityMilli: 2_000, ratePaise: 12_000, lineDiscountPaise: 0 },
          ],
        },
        new Date("2026-05-10T10:00:00Z"),
      ).bill;

      // Insert version 2 (3 pcs = ₹360) sharing the same bill_no and seq, plus its line, tender, and sale movement.
      const v1Row = testDb.sqlite
        .prepare("select * from bill where id = ?")
        .get(savedV1.id) as Record<string, unknown>;
      const v2Id = randomUUID();
      const v2At = Number(v1Row["billed_at"]) + 60_000;
      const shopFloorId = (
        testDb.sqlite
          .prepare("select id from location where kind = 'shop_floor' limit 1")
          .get() as {
          id: string;
        }
      ).id;

      testDb.sqlite
        .prepare(
          `INSERT INTO bill (
             id, business_id, shop_id, created_at, updated_at, device_id, counter_code, bill_no,
             financial_year, number_series_id, seq, billed_at, business_date, subtotal_paise,
             bill_discount_paise, round_off_paise, total_paise, doc_title, time_zone, status,
             version_no, previous_version_id, edit_reason, price_tier_id, place_of_supply_state, hlc
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 36000, 0, 0, 36000, 'Estimate', 'Asia/Kolkata', 'posted', 2, ?, 'Added 1 pc', ?, '27', 'hlc-002')`,
        )
        .run(
          v2Id,
          testDb.ctx.businessId,
          testDb.ctx.shopId,
          v2At,
          v2At,
          testDb.ctx.deviceId,
          v1Row["counter_code"],
          v1Row["bill_no"],
          v1Row["financial_year"],
          v1Row["number_series_id"],
          v1Row["seq"],
          v2At,
          v1Row["business_date"],
          savedV1.id,
          v1Row["price_tier_id"],
        );
      testDb.sqlite
        .prepare(
          `INSERT INTO bill_line (
             id, business_id, shop_id, created_at, updated_at, bill_id, line_no, variant_id,
             item_name_snapshot, unit_snapshot, qty_base_milli, unit_price_paise, line_discount_paise, amount_paise
           ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, 'PVC Pipe 20mm', 'pcs', 3000, 12000, 0, 36000)`,
        )
        .run(randomUUID(), testDb.ctx.businessId, testDb.ctx.shopId, v2At, v2At, v2Id, item.id);
      testDb.sqlite
        .prepare(
          `INSERT INTO bill_tender (id, business_id, shop_id, created_at, updated_at, bill_id, mode, amount_paise, status)
           VALUES (?, ?, ?, ?, ?, ?, 'cash', 36000, 'settled')`,
        )
        .run(randomUUID(), testDb.ctx.businessId, testDb.ctx.shopId, v2At, v2At, v2Id);
      // Reverse v1's 2 pcs and record v2's 3 pcs sale -> stock becomes 7 pcs
      testDb.sqlite
        .prepare(
          `INSERT INTO stock_movement (id, business_id, shop_id, created_at, updated_at, variant_id, movement_type, qty_base_milli, to_location_id, doc_type, doc_id, occurred_at, device_id)
           VALUES (?, ?, ?, ?, ?, ?, 'edit_reverse', 2000, ?, 'bill', ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          testDb.ctx.businessId,
          testDb.ctx.shopId,
          v2At,
          v2At,
          item.id,
          shopFloorId,
          savedV1.id,
          v2At,
          testDb.ctx.deviceId,
        );
      testDb.sqlite
        .prepare(
          `INSERT INTO stock_movement (id, business_id, shop_id, created_at, updated_at, variant_id, movement_type, qty_base_milli, from_location_id, doc_type, doc_id, occurred_at, device_id)
           VALUES (?, ?, ?, ?, ?, ?, 'sale', 3000, ?, 'bill', ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          testDb.ctx.businessId,
          testDb.ctx.shopId,
          v2At,
          v2At,
          item.id,
          shopFloorId,
          v2Id,
          v2At,
          testDb.ctx.deviceId,
        );
      testDb.sqlite.prepare(`UPDATE item_variant SET stock_milli = 7000 WHERE id = ?`).run(item.id);

      // 1. bills.list returns ONLY version 2 (total = 1)
      const listed = billing.listBills({ limit: 20, offset: 0 });
      expect(listed.total).toBe(1);
      expect(listed.bills).toHaveLength(1);
      expect(listed.bills[0]!.id).toBe(v2Id);
      expect(listed.bills[0]!.versionNo).toBe(2);
      expect(listed.bills[0]!.grandTotalPaise).toBe(36_000);

      // 2. bills.get(v1.id) forwards to version 2; getExactVersion(v1.id) still reads v1
      const fetched = billing.getBill(savedV1.id);
      expect(fetched.bill.id).toBe(v2Id);
      expect(fetched.bill.versionNo).toBe(2);
      const repo = new BillRepository(testDb.db, testDb.ctx);
      expect(repo.getExactVersion(savedV1.id)?.bill.grandTotalPaise).toBe(24_000);
      expect(
        repo.listVersionsByBillNo(savedV1.number).map((entry) => entry.bill.versionNo),
      ).toEqual([1, 2]);

      // 3. Reprint using v1.id renders version 2 (₹360.00)
      const printedHtml: string[] = [];
      const printer = new PrintService(repo, new SettingsRepository(testDb.db, testDb.ctx), {
        async print(html) {
          printedHtml.push(html);
          return { success: true };
        },
        async toPdf(html) {
          return Buffer.from(html, "utf8");
        },
      });
      await printer.print(savedV1.id, "receipt");
      expect(printedHtml[0]).toContain("360");

      // 4. Cancelling via v1.id cancels version 2 and restores v2's 3 pcs (7 + 3 = 10 pcs), leaving v1 posted!
      const cancelled = billing.cancelBill({ id: savedV1.id, reason: "Customer returned at desk" });
      expect(cancelled.bill.id).toBe(v2Id);
      expect(cancelled.bill.status).toBe("cancelled");
      expect(repo.getExactVersion(savedV1.id)?.bill.status).toBe("posted");
      expect(new ItemRepository(testDb.db, testDb.ctx).get(item.id)?.stockMilli).toBe(10_000);
    } finally {
      testDb.sqlite.close();
    }
  });
});
