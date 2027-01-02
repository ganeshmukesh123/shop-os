import { createTestDb } from "../../../../tests/helpers/testDb";
import { newId, nowMs } from "../../db/ids";
import { exceptionEvent, party, partyBalance, partyLedgerEntry } from "../../db/schema";
import { LedgerService } from "./LedgerService";
import { createPartyLedgerPort } from "./partyLedgerAdapter";

function createPartyFixture(
  testDb: ReturnType<typeof createTestDb>,
  name = "Ramesh Hardware",
  creditLimitPaise: number | null = 5_000_000,
) {
  const tier = testDb.sqlite
    .prepare("select id from price_tier where is_default = 1 limit 1")
    .get() as { id: string };
  const partyId = newId();
  const now = nowMs();
  testDb.db
    .insert(party)
    .values({
      id: partyId,
      businessId: testDb.ctx.businessId,
      shopId: testDb.ctx.shopId,
      createdAt: now,
      updatedAt: now,
      partyType: "customer",
      name,
      priceTierId: tier.id,
      creditLimitPaise,
      creditDays: 30,
    })
    .run();
  return partyId;
}

describe("LedgerService (T014, T015)", () => {
  it("posts an entry and updates party_balance atomically in the caller transaction, rolling back both on failure", () => {
    const testDb = createTestDb();
    try {
      const partyId = createPartyFixture(testDb);
      const ledger = new LedgerService(testDb.db, testDb.ctx);

      const posted = testDb.db.transaction((tx) =>
        ledger.postInTx(tx, {
          partyId,
          entryType: "bill_credit",
          amountPaise: 800_000,
          docType: "bill",
          docId: "bill-1",
          businessDate: "2027-01-02",
        }),
      );
      expect(posted.balancePaise).toBe(800_000);
      expect(ledger.repo.getStoredBalance(partyId)).toBe(800_000);

      // Simulate a failure later in the caller's transaction: both entry and balance roll back.
      expect(() =>
        testDb.db.transaction((tx) => {
          ledger.postInTx(tx, {
            partyId,
            entryType: "payment",
            amountPaise: -300_000,
            docType: "payment",
            docId: "pay-fail",
            businessDate: "2027-01-02",
          });
          throw new Error("Simulated downstream failure");
        }),
      ).toThrow("Simulated downstream failure");

      expect(testDb.db.select().from(partyLedgerEntry).all()).toHaveLength(1);
      expect(ledger.repo.getStoredBalance(partyId)).toBe(800_000);
    } finally {
      testDb.sqlite.close();
    }
  });

  it("detects a deliberately corrupted party_balance in verify, logs one exception_event, and rebuildPartyBalances restores it", () => {
    const testDb = createTestDb();
    try {
      const partyId = createPartyFixture(testDb);
      const ledger = new LedgerService(testDb.db, testDb.ctx);

      testDb.db.transaction((tx) => {
        ledger.postInTx(tx, {
          partyId,
          entryType: "opening_balance",
          amountPaise: 1_200_000,
          businessDate: "2027-01-01",
        });
        ledger.postInTx(tx, {
          partyId,
          entryType: "bill_credit",
          amountPaise: 800_000,
          docType: "bill",
          docId: "bill-2",
          businessDate: "2027-01-02",
        });
      });

      expect(ledger.verify().mismatches).toEqual([]);

      // Corrupt party_balance directly (as if a bug or external edit tampered with the projection).
      testDb.sqlite
        .prepare("update party_balance set balance_paise = 999 where party_id = ?")
        .run(partyId);

      const checkResult = ledger.verify();
      expect(checkResult.mismatches).toEqual([
        { partyId, storedBalancePaise: 999, summedBalancePaise: 2_000_000 },
      ]);

      // Must NOT silently fix the balance, and must log one exception_event.
      expect(testDb.db.select().from(partyBalance).all()[0]?.balancePaise).toBe(999);
      const alerts = testDb.db
        .select()
        .from(exceptionEvent)
        .all()
        .filter((event) => event.kind === "ledger_balance_mismatch");
      expect(alerts).toHaveLength(1);

      // rebuildPartyBalances restores the exact sum.
      ledger.rebuildPartyBalances();
      expect(ledger.repo.getStoredBalance(partyId)).toBe(2_000_000);
      expect(ledger.verify().mismatches).toEqual([]);
    } finally {
      testDb.sqlite.close();
    }
  });

  it("applies existing advance to new credit bills and re-allocates released payment on credit bill cancel", () => {
    const testDb = createTestDb();
    try {
      const partyId = createPartyFixture(testDb);
      const ledger = new LedgerService(testDb.db, testDb.ctx);
      const port = createPartyLedgerPort(ledger);

      // Post Bill A (₹100), Bill B (₹50), and a ₹40 payment allocated to Bill A.
      testDb.db.transaction((tx) => {
        const billA = port.postBillCredit(tx, {
          partyId,
          billId: "bill-a",
          amountPaise: 10_000,
          businessDate: "2027-01-01",
        });
        port.postBillCredit(tx, {
          partyId,
          billId: "bill-b",
          amountPaise: 5_000,
          businessDate: "2027-01-02",
        });
        const paymentEntry = ledger.postInTx(tx, {
          partyId,
          entryType: "payment",
          amountPaise: -4_000,
          docType: "payment",
          docId: "pay-1",
          businessDate: "2027-01-03",
        });
        ledger.repo.insertAllocation(tx, {
          settlingEntryId: paymentEntry.entry.id,
          settledEntryId: billA.entry.id,
          amountPaise: 4_000,
        });
      });

      // Cancel Bill A: ₹40 releases onto Bill B -> Bill B now has ₹10 open, Bill A excluded.
      testDb.db.transaction((tx) => {
        port.reverseBillCredit(tx, {
          billId: "bill-a",
          businessDate: "2027-01-04",
          note: "Cancelled",
        });
      });

      const openAfterCancel = ledger.listOpenDebtsInTx(testDb.db, partyId);
      expect(openAfterCancel).toHaveLength(1);
      expect(openAfterCancel[0]!.entry.docId).toBe("bill-b");
      expect(openAfterCancel[0]!.openPaise).toBe(1_000);
      expect(ledger.repo.getStoredBalance(partyId)).toBe(1_000);
    } finally {
      testDb.sqlite.close();
    }
  });
});
