import { randomUUID } from "node:crypto";
import { CommandGuard } from "../../src/main/ipc/guard";
import { BillingService } from "../../src/main/services/BillingService";
import { InventoryService } from "../../src/main/services/InventoryService";
import { createTestDb } from "../helpers/testDb";

describe("ledger.ageing query & performance (T027, T029)", () => {
  it("computes ageing across 50,000 open entries in under 1 second and matches manual totals", () => {
    const testDb = createTestDb();
    try {
      const guard = new CommandGuard(testDb.db, testDb.ctx, true);
      const { businessId, shopId, deviceId } = testDb.ctx;
      const now = Date.now();

      // Create 50 parties and 1,000 open bill_credit entries per party = 50,000 open entries.
      const retailTier = testDb.sqlite
        .prepare(`SELECT id FROM price_tier WHERE code = 'retail' LIMIT 1`)
        .get() as { id: string };
      const partyIds: string[] = [];
      const insertParty = testDb.sqlite.prepare(
        `INSERT INTO party (id, business_id, shop_id, created_at, updated_at, party_type, name, price_tier_id, is_active)
         VALUES (?, ?, ?, ?, ?, 'customer', ?, ?, 1)`,
      );
      const insertEntry = testDb.sqlite.prepare(
        `INSERT INTO party_ledger_entry (
           id, business_id, shop_id, created_at, updated_at, party_id, entry_type,
           amount_paise, business_date, device_id, occurred_at
         ) VALUES (?, ?, ?, ?, ?, ?, 'bill_credit', ?, ?, ?, ?)`,
      );

      // Four dates corresponding to 0-30, 31-60, 61-90, 90+ relative to 2026-07-01.
      const bucketDates = ["2026-06-20", "2026-05-20", "2026-04-20", "2026-03-01"];
      const expected = { d0to30: 0, d31to60: 0, d61to90: 0, over90: 0 };

      const seedAll = testDb.sqlite.transaction(() => {
        for (let partyIdx = 0; partyIdx < 50; partyIdx += 1) {
          const partyId = `perf-party-${String(partyIdx).padStart(3, "0")}`;
          partyIds.push(partyId);
          insertParty.run(
            partyId,
            businessId,
            shopId,
            now,
            now,
            `Party ${partyIdx}`,
            retailTier.id,
          );
          for (let entryIdx = 0; entryIdx < 1000; entryIdx += 1) {
            const bucketMod = entryIdx % 4;
            const amount = (bucketMod + 1) * 10_000; // ₹100, ₹200, ₹300, ₹400
            insertEntry.run(
              `e-${partyIdx}-${entryIdx}`,
              businessId,
              shopId,
              now,
              now,
              partyId,
              amount,
              bucketDates[bucketMod],
              deviceId,
              now + entryIdx,
            );
            if (bucketMod === 0) expected.d0to30 += amount;
            else if (bucketMod === 1) expected.d31to60 += amount;
            else if (bucketMod === 2) expected.d61to90 += amount;
            else expected.over90 += amount;
          }
        }
      });
      seedAll();

      const startedAt = performance.now();
      const result = guard.ledger.ageing({ todayBusinessDate: "2026-07-01" });
      const elapsedMs = performance.now() - startedAt;

      expect(elapsedMs).toBeLessThan(1000);
      expect(result.rows).toHaveLength(50);
      expect(result.totals.d0to30).toBe(expected.d0to30);
      expect(result.totals.d31to60).toBe(expected.d31to60);
      expect(result.totals.d61to90).toBe(expected.d61to90);
      expect(result.totals.over90).toBe(expected.over90);
      expect(result.totals.totalOpenPaise).toBe(
        expected.d0to30 + expected.d31to60 + expected.d61to90 + expected.over90,
      );
      expect(result.rows[0]!.bills).toHaveLength(1000);
    } finally {
      testDb.sqlite.close();
    }
  });

  it("auto-settles a new credit bill from a negative opening balance advance and excludes fully allocated negative purchase bills", async () => {
    const testDb = createTestDb();
    try {
      const guard = new CommandGuard(testDb.db, testDb.ctx, true);
      const owner = await guard.ownerAccess.setupOwner({ name: "Owner", pin: "4826" });
      await guard.session.signIn(owner.user.id, "4826");
      const inventory = new InventoryService(testDb.db, testDb.ctx);
      const item = inventory.createItem({
        name: "Wall Putty 20kg",
        unit: "pcs",
        pricePaise: 50_000,
        openingQtyMilli: 100_000,
      }).item;
      const billing = new BillingService(testDb.db, testDb.ctx);

      // Customer with -₹1,000 opening advance
      const customer = guard.parties.create({
        type: "customer",
        name: "Advance Customer",
        phones: [],
        creditLimitPaise: 1_000_000,
        creditDays: 30,
      }).party;
      guard.ledger.postInTx(testDb.db, {
        partyId: customer.id,
        entryType: "opening_balance",
        amountPaise: -100_000,
        businessDate: "2026-04-01",
      });

      // Credit bill of ₹1,500 -> ₹1,000 settled automatically by opening advance, ₹500 remains open
      billing.saveBill(
        {
          clientBillId: randomUUID(),
          partyId: customer.id,
          paymentMode: "credit",
          billDiscountPaise: 0,
          lines: [
            { itemId: item.id, quantityMilli: 1000, ratePaise: 150_000, lineDiscountPaise: 0 },
          ],
        },
        new Date("2026-05-01T10:00:00Z"),
        owner.user.id,
        { userId: owner.user.id, approvals: guard.approvals, audit: guard.audit, cash: guard.cash },
      );

      const customerAgeing = guard.ledger.ageing({
        partyId: customer.id,
        todayBusinessDate: "2026-05-15",
      });
      expect(customerAgeing.rows).toHaveLength(1);
      expect(customerAgeing.rows[0]!.totalOpenPaise).toBe(50_000);
      expect(customerAgeing.rows[0]!.bills).toHaveLength(1);
      expect(customerAgeing.rows[0]!.bills[0]!.openPaise).toBe(50_000);

      // Distributor with a negative purchase_bill fully allocated by a payment_out (009 schema readiness)
      const now = Date.now();
      const { businessId, shopId, deviceId } = testDb.ctx;
      const distributor = guard.parties.create({
        type: "distributor",
        name: "Apex Paint Distributors",
        phones: [],
      }).party;

      testDb.sqlite
        .prepare(
          `INSERT INTO ledger_entry_type (id, business_id, shop_id, created_at, updated_at, code, sign)
           VALUES (?, ?, ?, ?, ?, 'purchase_bill', 'negative'),
                  (?, ?, ?, ?, ?, 'payment_out', 'positive')`,
        )
        .run(
          randomUUID(),
          businessId,
          shopId,
          now,
          now,
          randomUUID(),
          businessId,
          shopId,
          now,
          now,
        );

      const purchaseId = randomUUID();
      const payOutId = randomUUID();
      testDb.sqlite
        .prepare(
          `INSERT INTO party_ledger_entry (
             id, business_id, shop_id, created_at, updated_at, party_id, entry_type,
             amount_paise, business_date, device_id, occurred_at
           ) VALUES (?, ?, ?, ?, ?, ?, 'purchase_bill', -300000, '2026-04-01', ?, ?),
                    (?, ?, ?, ?, ?, ?, 'payment_out', 300000, '2026-04-10', ?, ?)`,
        )
        .run(
          purchaseId,
          businessId,
          shopId,
          now,
          now,
          distributor.id,
          deviceId,
          now,
          payOutId,
          businessId,
          shopId,
          now,
          now,
          distributor.id,
          deviceId,
          now + 1,
        );

      // Allocate full ₹3,000 against the -₹3,000 purchase_bill
      testDb.sqlite
        .prepare(
          `INSERT INTO ledger_allocation (
             id, business_id, shop_id, created_at, updated_at,
             settling_entry_id, settled_entry_id, amount_paise
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 300000)`,
        )
        .run(randomUUID(), businessId, shopId, now, now, payOutId, purchaseId);

      const distAgeing = guard.ledger.ageing({
        partyId: distributor.id,
        todayBusinessDate: "2026-06-01",
      });
      expect(distAgeing.rows).toHaveLength(0);
      expect(distAgeing.totals.totalOpenPaise).toBe(0);
    } finally {
      testDb.sqlite.close();
    }
  });
});
