import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { CoreError } from "@shopos/core";
import { itemVariant } from "../../src/main/db/itemSchema";
import { priceTier } from "../../src/main/db/variantDetailSchema";
import { BillingService } from "../../src/main/services/BillingService";
import { InventoryService } from "../../src/main/services/InventoryService";
import { LedgerService } from "../../src/main/services/ledger/LedgerService";
import { PartyService } from "../../src/main/services/parties/PartyService";
import { createTestDb } from "../helpers/testDb";

describe("bills.save with party, tier, and warranty customer rules (003 T023)", () => {
  it("stores partyId, priceTierId, and snapshot customerName, and enforces CUSTOMER_REQUIRED", () => {
    const testDb = createTestDb();
    try {
      const inventory = new InventoryService(testDb.db, testDb.ctx);
      const pipe = inventory.createItem({
        name: "PVC Pipe 1 in",
        unit: "pcs",
        pricePaise: 12_000,
        openingQtyMilli: 20_000,
      }).item;

      const motor = inventory.createItem({
        name: "Submersible Motor 1HP",
        unit: "pcs",
        pricePaise: 450_000,
        openingQtyMilli: 5_000,
      }).item;
      testDb.db
        .update(itemVariant)
        .set({ warrantyMonths: 12, purchasePricePaise: 350_000 })
        .where(eq(itemVariant.id, motor.id))
        .run();

      const parties = new PartyService(
        testDb.db,
        testDb.ctx,
        new LedgerService(testDb.db, testDb.ctx),
      );
      const sharma = parties.create({
        type: "contractor",
        name: "Sharma Builders",
        phones: [{ phone: "9876543210", isPrimary: true }],
        tierCode: "contractor",
      });

      const billing = new BillingService(testDb.db, testDb.ctx);

      // 1. Non-Retail tier without partyId -> CUSTOMER_REQUIRED
      let nonRetailErr: unknown;
      try {
        billing.saveBill({
          clientBillId: randomUUID(),
          tierCode: "contractor",
          paymentMode: "cash",
          billDiscountPaise: 0,
          lines: [
            { itemId: pipe.id, quantityMilli: 1000, ratePaise: 11_000, lineDiscountPaise: 0 },
          ],
        });
      } catch (err) {
        nonRetailErr = err;
      }
      expect(nonRetailErr).toBeInstanceOf(CoreError);
      expect((nonRetailErr as CoreError).code).toBe("CUSTOMER_REQUIRED");

      // 2. Warranty-tracked item without partyId -> CUSTOMER_REQUIRED
      let warrantyErr: unknown;
      try {
        billing.saveBill({
          clientBillId: randomUUID(),
          paymentMode: "cash",
          billDiscountPaise: 0,
          lines: [
            { itemId: motor.id, quantityMilli: 1000, ratePaise: 450_000, lineDiscountPaise: 0 },
          ],
        });
      } catch (err) {
        warrantyErr = err;
      }
      expect(warrantyErr).toBeInstanceOf(CoreError);
      expect((warrantyErr as CoreError).code).toBe("CUSTOMER_REQUIRED");

      // 3. With partyId + tierCode -> saves partyId, priceTierId, snapshot name, discount share & cost
      const contractorTier = testDb.db
        .select()
        .from(priceTier)
        .where(eq(priceTier.code, "contractor"))
        .get()!;

      const saved = billing.saveBill({
        clientBillId: randomUUID(),
        partyId: sharma.party.id,
        tierCode: "contractor",
        paymentMode: "cash",
        billDiscountPaise: 1_000,
        lines: [
          { itemId: pipe.id, quantityMilli: 2000, ratePaise: 11_000, lineDiscountPaise: 0 },
          { itemId: motor.id, quantityMilli: 1000, ratePaise: 450_000, lineDiscountPaise: 0 },
        ],
      });

      expect(saved.bill.partyId).toBe(sharma.party.id);
      expect(saved.bill.priceTierId).toBe(contractorTier.id);
      expect(saved.bill.customerName).toBe("Sharma Builders");
      const shareSum = saved.lines.reduce(
        (total, line) => total + (line.billDiscountSharePaise ?? 0),
        0,
      );
      expect(shareSum).toBe(1_000);
      expect(saved.lines[1]?.costPaise).toBe(350_000);
    } finally {
      testDb.sqlite.close();
    }
  });
});
