import { eq } from "drizzle-orm";
import { itemVariant } from "../../db/itemSchema";
import { itemBatch, itemPrice, priceTier } from "../../db/variantDetailSchema";
import { newId, nowMs } from "../../db/ids";
import { InventoryService } from "../InventoryService";
import { LedgerService } from "../ledger/LedgerService";
import { PartyService } from "../parties/PartyService";
import { PriceLinesService } from "./PriceLinesService";
import { createTestDb } from "../../../../tests/helpers/testDb";

describe("PriceLinesService (003 T021)", () => {
  it("resolves party > tier > retail, keeps manual prices, lists batches oldest first, and performs no writes", () => {
    const testDb = createTestDb();
    try {
      const inventory = new InventoryService(testDb.db, testDb.ctx);
      const pipe = inventory.createItem({
        name: "PVC Pipe 1 in",
        unit: "pcs",
        pricePaise: 12_000, // Retail ₹120
        openingQtyMilli: 20_000,
      }).item;

      // Set purchase price fallback ₹90
      testDb.db
        .update(itemVariant)
        .set({ purchasePricePaise: 9_000 })
        .where(eq(itemVariant.id, pipe.id))
        .run();

      const contractorTier = testDb.db
        .select()
        .from(priceTier)
        .where(eq(priceTier.code, "contractor"))
        .get()!;

      const now = nowMs();
      // Contractor tier price ₹110
      testDb.db
        .insert(itemPrice)
        .values({
          id: newId(),
          businessId: testDb.ctx.businessId,
          shopId: testDb.ctx.shopId,
          createdAt: now,
          updatedAt: now,
          variantId: pipe.id,
          tierId: contractorTier.id,
          pricePaise: 11_000,
        })
        .run();

      // Two batches: newer batch inserted first, older batch second — service must sort oldest first!
      const newerBatchId = newId();
      const olderBatchId = newId();
      testDb.db
        .insert(itemBatch)
        .values([
          {
            id: newerBatchId,
            businessId: testDb.ctx.businessId,
            shopId: testDb.ctx.shopId,
            createdAt: now,
            updatedAt: now,
            variantId: pipe.id,
            batchCode: "B-NEW",
            mrpPaise: 15_000,
            mrpPackQtyMilli: 1000,
            landedCostPaise: 9_800,
            receivedAt: now - 10_000,
          },
          {
            id: olderBatchId,
            businessId: testDb.ctx.businessId,
            shopId: testDb.ctx.shopId,
            createdAt: now,
            updatedAt: now,
            variantId: pipe.id,
            batchCode: "B-OLD",
            mrpPaise: 13_000,
            mrpPackQtyMilli: 1000,
            landedCostPaise: 9_500,
            receivedAt: now - 50_000,
          },
        ])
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
      parties.setPrices(sharma.party.id, [{ itemId: pipe.id, pricePaise: 10_500 }]); // Party ₹105

      const pricer = new PriceLinesService(testDb.db, testDb.ctx);
      const beforeChanges = testDb.sqlite.prepare("SELECT total_changes() as c").get() as {
        c: number;
      };

      // 1. Retail default -> ₹120, oldest batch picked
      const retailRes = pricer.priceLines({
        lines: [{ itemId: pipe.id, quantityMilli: 1000, isManualPrice: false }],
      });
      expect(retailRes.tierCode).toBe("retail");
      expect(retailRes.lines[0]?.unitPricePaise).toBe(12_000);
      expect(retailRes.lines[0]?.priceSource).toBe("retail");
      expect(retailRes.lines[0]?.selectedBatchId).toBe(olderBatchId);
      expect(retailRes.lines[0]?.batches.map((batch) => batch.id)).toEqual([
        olderBatchId,
        newerBatchId,
      ]);
      expect(retailRes.lines[0]?.mrpCapPaise).toBe(13_000);
      expect(retailRes.lines[0]?.costPaise).toBe(9_500);
      expect(retailRes.lines[0]?.guard).toBe("ok");

      // 2. Contractor tier -> ₹110
      const tierRes = pricer.priceLines({
        tierCode: "contractor",
        lines: [{ itemId: pipe.id, quantityMilli: 1000, isManualPrice: false }],
      });
      expect(tierRes.lines[0]?.unitPricePaise).toBe(11_000);
      expect(tierRes.lines[0]?.priceSource).toBe("tier");

      // 3. Party price beats tier price -> ₹105
      const partyRes = pricer.priceLines({
        partyId: sharma.party.id,
        lines: [{ itemId: pipe.id, quantityMilli: 1000, isManualPrice: false }],
      });
      expect(partyRes.tierCode).toBe("contractor");
      expect(partyRes.lines[0]?.unitPricePaise).toBe(10_500);
      expect(partyRes.lines[0]?.priceSource).toBe("party");

      // 4. Manual price is kept even with party + flags below_cost or above_mrp
      const manualLow = pricer.priceLines({
        partyId: sharma.party.id,
        lines: [
          {
            itemId: pipe.id,
            quantityMilli: 1000,
            ratePaise: 9_000,
            isManualPrice: true,
          },
        ],
      });
      expect(manualLow.lines[0]?.unitPricePaise).toBe(9_000);
      expect(manualLow.lines[0]?.priceSource).toBe("manual");
      expect(manualLow.lines[0]?.guard).toBe("below_cost");

      const manualHigh = pricer.priceLines({
        lines: [
          {
            itemId: pipe.id,
            quantityMilli: 1000,
            ratePaise: 14_000,
            isManualPrice: true,
          },
        ],
      });
      expect(manualHigh.lines[0]?.guard).toBe("above_mrp");

      // Switching to newer batch (MRP ₹150) clears above_mrp
      const switchedBatch = pricer.priceLines({
        lines: [
          {
            itemId: pipe.id,
            quantityMilli: 1000,
            ratePaise: 14_000,
            isManualPrice: true,
            batchId: newerBatchId,
          },
        ],
      });
      expect(switchedBatch.lines[0]?.selectedBatchId).toBe(newerBatchId);
      expect(switchedBatch.lines[0]?.mrpCapPaise).toBe(15_000);
      expect(switchedBatch.lines[0]?.guard).toBe("ok");

      // Zero database writes performed
      const afterChanges = testDb.sqlite.prepare("SELECT total_changes() as c").get() as {
        c: number;
      };
      expect(afterChanges.c).toBe(beforeChanges.c);
    } finally {
      testDb.sqlite.close();
    }
  });
});
