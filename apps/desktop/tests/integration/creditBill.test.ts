import { randomUUID } from "node:crypto";
import { CoreError } from "@shopos/core";
import { billTender, partyLedgerEntry } from "../../src/main/db/schema";
import { CommandGuard } from "../../src/main/ipc/guard";
import { BillingService } from "../../src/main/services/BillingService";
import { InventoryService } from "../../src/main/services/InventoryService";
import { createTestDb } from "../helpers/testDb";

async function setupCreditFixture() {
  const testDb = createTestDb();
  const guard = new CommandGuard(testDb.db, testDb.ctx, true);
  const owner = await guard.ownerAccess.setupOwner({ name: "Owner", pin: "4826" });
  await guard.session.signIn(owner.user.id, "4826");
  const counter = await guard.userAdmin.create({
    name: "Counter",
    role: "counter",
    pin: "1234",
  });
  const inventory = new InventoryService(testDb.db, testDb.ctx);
  const item = inventory.createItem({
    name: "Asian Paints Apex 1L",
    unit: "pcs",
    pricePaise: 10_000, // ₹100
    openingQtyMilli: 100_000,
  }).item;

  const billing = new BillingService(testDb.db, testDb.ctx);
  const party = guard.parties.create({
    type: "contractor",
    name: "Sharma Builders",
    phones: [{ phone: "9876543210", isPrimary: true }],
    creditLimitPaise: 50_000, // ₹500
    creditDays: 30,
  }).party;

  const actorFor = (userId: string) => ({
    userId,
    approvals: guard.approvals,
    audit: guard.audit,
    cash: guard.cash,
  });

  return {
    testDb,
    guard,
    ownerId: owner.user.id,
    counterId: counter.id,
    item,
    billing,
    party,
    actorFor,
  };
}

describe("credit bills & cancellation (T017, T020)", () => {
  it("requires partyId for credit mode, posts bill + credit tender + bill_credit atomically, and is idempotent by clientBillId", async () => {
    const fixture = await setupCreditFixture();
    try {
      const { billing, item, party, counterId, actorFor, guard } = fixture;
      await guard.session.signIn(counterId, "1234");

      // Missing partyId -> CREDIT_NEEDS_PARTY
      let missingPartyErr: unknown;
      try {
        billing.saveBill(
          {
            clientBillId: randomUUID(),
            paymentMode: "credit",
            billDiscountPaise: 0,
            lines: [
              { itemId: item.id, quantityMilli: 1000, ratePaise: 10_000, lineDiscountPaise: 0 },
            ],
          },
          new Date("2027-01-05T10:00:00Z"),
          counterId,
          actorFor(counterId),
        );
      } catch (error) {
        missingPartyErr = error;
      }
      expect(missingPartyErr).toBeInstanceOf(CoreError);
      expect((missingPartyErr as CoreError).code).toBe("CREDIT_NEEDS_PARTY");

      // Valid credit bill within limit.
      const clientBillId = randomUUID();
      const firstSave = billing.saveBill(
        {
          clientBillId,
          partyId: party.id,
          paymentMode: "credit",
          billDiscountPaise: 0,
          lines: [
            { itemId: item.id, quantityMilli: 2000, ratePaise: 10_000, lineDiscountPaise: 0 },
          ],
        },
        new Date("2027-01-05T10:00:00Z"),
        counterId,
        actorFor(counterId),
      );
      expect(firstSave.bill.paymentMode).toBe("credit");
      expect(firstSave.bill.partyId).toBe(party.id);
      expect(guard.ledger.repo.getStoredBalance(party.id)).toBe(20_000);

      // Retrying with the same clientBillId posts nothing twice.
      const retrySave = billing.saveBill(
        {
          clientBillId,
          partyId: party.id,
          paymentMode: "credit",
          billDiscountPaise: 0,
          lines: [
            { itemId: item.id, quantityMilli: 2000, ratePaise: 10_000, lineDiscountPaise: 0 },
          ],
        },
        new Date("2027-01-05T10:00:00Z"),
        counterId,
        actorFor(counterId),
      );
      expect(retrySave.bill.id).toBe(firstSave.bill.id);
      expect(fixture.testDb.db.select().from(partyLedgerEntry).all()).toHaveLength(1);
    } finally {
      fixture.testDb.sqlite.close();
    }
  });

  it("requires over_credit approval when over limit or overdue and stores approval_id on bill_tender", async () => {
    const fixture = await setupCreditFixture();
    try {
      const { billing, item, party, counterId, ownerId, actorFor, guard } = fixture;
      await guard.session.signIn(counterId, "1234");

      // Over limit: limit ₹500, bill ₹600 -> APPROVAL_REQUIRED
      const clientBillId = randomUUID();
      let caught: unknown;
      try {
        billing.saveBill(
          {
            clientBillId,
            partyId: party.id,
            paymentMode: "credit",
            billDiscountPaise: 0,
            lines: [
              { itemId: item.id, quantityMilli: 6000, ratePaise: 10_000, lineDiscountPaise: 0 },
            ],
          },
          new Date("2027-01-05T10:00:00Z"),
          counterId,
          actorFor(counterId),
        );
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(CoreError);
      expect((caught as CoreError).code).toBe("APPROVAL_REQUIRED");

      // Request + Owner PIN approve on-device.
      const requested = guard.approvals.request({
        kind: "over_credit",
        subjectType: "draft_bill",
        subjectId: clientBillId,
        amountPaise: 60_000,
        detail: { partyId: party.id },
      });
      await guard.approvals.decideAtCounter({
        approvalId: requested.id,
        approverUserId: ownerId,
        pin: "4826",
        decision: "approve",
      });

      const saved = billing.saveBill(
        {
          clientBillId,
          partyId: party.id,
          paymentMode: "credit",
          billDiscountPaise: 0,
          lines: [
            { itemId: item.id, quantityMilli: 6000, ratePaise: 10_000, lineDiscountPaise: 0 },
          ],
          approvalIds: [requested.id],
        },
        new Date("2027-01-05T10:00:00Z"),
        counterId,
        actorFor(counterId),
      );
      const tenders = fixture.testDb.db.select().from(billTender).all();
      expect(tenders.find((tender) => tender.billId === saved.bill.id)?.approvalId).toBe(
        requested.id,
      );

      // Overdue check: 45 days later with creditDays 30 -> APPROVAL_REQUIRED even for ₹100.
      let overdueErr: unknown;
      try {
        billing.saveBill(
          {
            clientBillId: randomUUID(),
            partyId: party.id,
            paymentMode: "credit",
            billDiscountPaise: 0,
            lines: [
              { itemId: item.id, quantityMilli: 1000, ratePaise: 10_000, lineDiscountPaise: 0 },
            ],
          },
          new Date("2027-02-20T10:00:00Z"),
          counterId,
          actorFor(counterId),
        );
      } catch (error) {
        overdueErr = error;
      }
      expect(overdueErr).toBeInstanceOf(CoreError);
      expect((overdueErr as CoreError).code).toBe("APPROVAL_REQUIRED");
    } finally {
      fixture.testDb.sqlite.close();
    }
  });

  it("cancelling credit bill A (₹100, ₹40 paid) releases ₹40 onto older positive opening balance (₹30) first, then open bill B (₹50 -> ₹40 open)", async () => {
    const fixture = await setupCreditFixture();
    try {
      const { billing, item, party, ownerId, actorFor, guard } = fixture;
      await guard.session.signIn(ownerId, "4826");

      // Post older positive opening balance of ₹30 (2026-12-20).
      const openingEntry = fixture.testDb.db.transaction((tx) =>
        guard.ledger.postInTx(tx, {
          partyId: party.id,
          entryType: "opening_balance",
          amountPaise: 3_000,
          businessDate: "2026-12-20",
        }),
      );

      // Credit bill A (₹100 on 2027-01-01) and credit bill B (₹50 on 2027-01-05).
      const billA = billing.saveBill(
        {
          clientBillId: randomUUID(),
          partyId: party.id,
          paymentMode: "credit",
          billDiscountPaise: 0,
          lines: [
            { itemId: item.id, quantityMilli: 1000, ratePaise: 10_000, lineDiscountPaise: 0 },
          ],
        },
        new Date("2027-01-01T10:00:00Z"),
        ownerId,
      );
      const billB = billing.saveBill(
        {
          clientBillId: randomUUID(),
          partyId: party.id,
          paymentMode: "credit",
          billDiscountPaise: 0,
          lines: [{ itemId: item.id, quantityMilli: 1000, ratePaise: 5_000, lineDiscountPaise: 0 }],
        },
        new Date("2027-01-05T10:00:00Z"),
        ownerId,
      );

      // Apply ₹40 payment to bill A.
      const billAEntry = guard.ledger.repo.getBillCreditEntry(billA.bill.id)!;
      fixture.testDb.db.transaction((tx) => {
        const pay = guard.ledger.postInTx(tx, {
          partyId: party.id,
          entryType: "payment",
          amountPaise: -4_000,
          docType: "payment",
          docId: "pay-40",
          businessDate: "2027-01-06",
        });
        guard.ledger.repo.insertAllocation(tx, {
          settlingEntryId: pay.entry.id,
          settledEntryId: billAEntry.id,
          amountPaise: 4_000,
        });
      });

      // Cancel bill A -> ₹40 released: settles ₹30 opening balance first, then ₹10 of bill B (leaving ₹40 open on B).
      billing.cancelBill(
        { id: billA.bill.id, reason: "Wrong customer" },
        new Date("2027-01-07T10:00:00Z"),
      );

      const openAfter = guard.ledger.listOpenDebtsInTx(fixture.testDb.db, party.id);
      expect(
        openAfter.map((itemRow) => ({ id: itemRow.entry.id, openPaise: itemRow.openPaise })),
      ).toEqual([
        { id: guard.ledger.repo.getBillCreditEntry(billB.bill.id)!.id, openPaise: 4_000 },
      ]);
      expect(openAfter.some((row) => row.entry.id === openingEntry.entry.id)).toBe(false);
      expect(openAfter.some((row) => row.entry.id === billAEntry.id)).toBe(false);
      expect(guard.ledger.repo.getStoredBalance(party.id)).toBe(4_000);
      expect(guard.ledger.verify().mismatches).toEqual([]);
      expect(actorFor(ownerId).userId).toBe(ownerId);
    } finally {
      fixture.testDb.sqlite.close();
    }
  });
});
