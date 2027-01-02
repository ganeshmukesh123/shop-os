import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { CoreError } from "@shopos/core";
import { ledgerAllocation, partyLedgerEntry, payment } from "../../db/schema";
import { CommandGuard } from "../../ipc/guard";
import { BillingService } from "../BillingService";
import { InventoryService } from "../InventoryService";
import type { IHtmlRenderer } from "../PrintService";
import { PaymentService } from "./PaymentService";
import { createTestDb } from "../../../../tests/helpers/testDb";

async function setupPaymentsFixture(nowMsValue = new Date("2026-06-15T10:00:00Z").getTime()) {
  const testDb = createTestDb();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-pay-test-"));
  const guard = new CommandGuard(testDb.db, testDb.ctx, true);
  const owner = await guard.ownerAccess.setupOwner({ name: "Owner", pin: "4826" });
  await guard.session.signIn(owner.user.id, "4826");

  const inventory = new InventoryService(testDb.db, testDb.ctx);
  const item = inventory.createItem({
    name: "Asian Paints 10L",
    unit: "pcs",
    pricePaise: 100_000, // ₹1,000
    openingQtyMilli: 100_000,
  }).item;

  const billing = new BillingService(testDb.db, testDb.ctx);
  const printedHtml: string[] = [];
  const stubRenderer: IHtmlRenderer = {
    async print(html) {
      printedHtml.push(html);
      return { success: true };
    },
    async toPdf(html) {
      return Buffer.from(`%PDF-1.4\n${html}`, "utf8");
    },
  };

  let currentMs = nowMsValue;
  const payments = new PaymentService(testDb.db, testDb.ctx, {
    dataDir,
    htmlRenderer: stubRenderer,
    ledger: guard.ledger,
    now: () => currentMs,
  });

  const actor = {
    userId: owner.user.id,
    approvals: guard.approvals,
    audit: guard.audit,
    cash: guard.cash,
  };

  const partyA = guard.parties.create({
    type: "contractor",
    name: "Sharma Builders",
    phones: [{ phone: "9876543210", isPrimary: true }],
    creditLimitPaise: 5_000_000, // ₹50,000
    creditDays: 30,
  }).party;

  const partyB = guard.parties.create({
    type: "customer",
    name: "Verma Interiors",
    phones: [{ phone: "9123456789", isPrimary: true }],
    creditLimitPaise: 5_000_000,
    creditDays: 30,
  }).party;

  const createCreditBill = (partyId: string, rupees: number, isoDate: string) =>
    billing.saveBill(
      {
        clientBillId: randomUUID(),
        partyId,
        paymentMode: "credit",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: item.id,
            quantityMilli: 1000,
            ratePaise: rupees * 100,
            lineDiscountPaise: 0,
          },
        ],
      },
      new Date(`${isoDate}T10:00:00Z`),
      owner.user.id,
      actor,
    ).bill;

  return {
    testDb,
    dataDir,
    guard,
    billing,
    payments,
    actor,
    partyA,
    partyB,
    printedHtml,
    createCreditBill,
    setNow: (ms: number) => {
      currentMs = ms;
    },
    cleanup: () => {
      testDb.sqlite.close();
      fs.rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

describe("PaymentService (T026, T028, T030)", () => {
  it("allocates ₹6,000 oldest-first across ₹3k/₹5k/₹2k bills, issues RC1/26-27/00001, and is idempotent by clientPaymentId", async () => {
    const fixture = await setupPaymentsFixture();
    try {
      const { payments, partyA, actor, createCreditBill, guard } = fixture;
      const bill1 = createCreditBill(partyA.id, 3000, "2026-04-01");
      const bill2 = createCreditBill(partyA.id, 5000, "2026-04-15");
      const bill3 = createCreditBill(partyA.id, 2000, "2026-05-01");

      const clientPaymentId = randomUUID();
      const first = payments.receive(
        {
          clientPaymentId,
          partyId: partyA.id,
          mode: "cash",
          amountPaise: 600_000, // ₹6,000
        },
        actor,
      );

      expect(first.payment.receiptNo).toBe("RC1/26-27/00001");
      expect(first.advancePaise).toBe(0);
      expect(first.allocations).toHaveLength(2);
      expect(first.allocations[0]!.amountPaise).toBe(300_000);
      expect(first.allocations[1]!.amountPaise).toBe(300_000);
      expect(first.entry.runningBalancePaise).toBe(400_000); // ₹4,000 remaining

      // Open amounts: bill1=0, bill2=₹2,000, bill3=₹2,000
      const aged = guard.ledger.ageing({ partyId: partyA.id, todayBusinessDate: "2026-06-15" });
      expect(aged.rows).toHaveLength(1);
      expect(aged.rows[0]!.bills.map((row) => [row.billNo, row.openPaise])).toEqual([
        [bill2.number, 200_000],
        [bill3.number, 200_000],
      ]);
      expect(bill1.number).toBeTruthy();

      // Retry with same clientPaymentId returns existing payment with zero duplicate entries.
      const retry = payments.receive(
        {
          clientPaymentId,
          partyId: partyA.id,
          mode: "cash",
          amountPaise: 600_000,
        },
        actor,
      );
      expect(retry.payment.id).toBe(first.payment.id);
      expect(retry.payment.receiptNo).toBe("RC1/26-27/00001");
      expect(fixture.testDb.db.select().from(payment).all()).toHaveLength(1);
    } finally {
      fixture.cleanup();
    }
  });

  it("allocates selected bill first when allocateTo is provided, and leaves excess as advancePaise", async () => {
    const fixture = await setupPaymentsFixture();
    try {
      const { payments, partyA, actor, createCreditBill, guard } = fixture;
      const bill1 = createCreditBill(partyA.id, 3000, "2026-04-01");
      const bill2 = createCreditBill(partyA.id, 2000, "2026-05-01");

      // Pay ₹500 explicitly targeting bill2 first.
      const selected = payments.receive(
        {
          clientPaymentId: randomUUID(),
          partyId: partyA.id,
          mode: "cash",
          amountPaise: 50_000,
          allocateTo: [bill2.id],
        },
        actor,
      );
      expect(selected.allocations).toHaveLength(1);
      expect(selected.allocations[0]!.amountPaise).toBe(50_000);
      expect(selected.advancePaise).toBe(0);

      const openAfterSelect = guard.ledger.ageing({
        partyId: partyA.id,
        todayBusinessDate: "2026-06-15",
      });
      expect(openAfterSelect.rows[0]!.bills.map((row) => [row.billNo, row.openPaise])).toEqual([
        [bill1.number, 300_000],
        [bill2.number, 150_000],
      ]);

      // Pay ₹6,000 -> clears remaining ₹4,500 and keeps ₹1,500 as advance.
      const excess = payments.receive(
        {
          clientPaymentId: randomUUID(),
          partyId: partyA.id,
          mode: "cash",
          amountPaise: 600_000,
        },
        actor,
      );
      expect(excess.advancePaise).toBe(150_000);
      expect(excess.entry.runningBalancePaise).toBe(-150_000);

      // Next credit bill of ₹2,000 automatically consumes ₹1,500 advance -> ₹500 open.
      const bill3 = createCreditBill(partyA.id, 2000, "2026-06-15");
      const openAfterAdvance = guard.ledger.ageing({
        partyId: partyA.id,
        todayBusinessDate: "2026-06-15",
      });
      expect(openAfterAdvance.rows[0]!.bills.map((row) => [row.billNo, row.openPaise])).toEqual([
        [bill3.number, 50_000],
      ]);
    } finally {
      fixture.cleanup();
    }
  });

  it("rejects mixed-party allocateTo without writing payment, ledger entry, allocations, or receipt", async () => {
    const fixture = await setupPaymentsFixture();
    try {
      const { payments, partyA, partyB, actor, createCreditBill, testDb } = fixture;
      const billA = createCreditBill(partyA.id, 3000, "2026-04-01");
      const billB = createCreditBill(partyB.id, 2000, "2026-04-02");

      const entriesBefore = testDb.db.select().from(partyLedgerEntry).all().length;
      const allocsBefore = testDb.db.select().from(ledgerAllocation).all().length;

      let caught: unknown;
      try {
        payments.receive(
          {
            clientPaymentId: randomUUID(),
            partyId: partyA.id,
            mode: "cash",
            amountPaise: 400_000,
            allocateTo: [billA.id, billB.id],
          },
          actor,
        );
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(CoreError);
      expect((caught as CoreError).code).toBe("INVALID_FIELD");
      expect(testDb.db.select().from(payment).all()).toHaveLength(0);
      expect(testDb.db.select().from(partyLedgerEntry).all()).toHaveLength(entriesBefore);
      expect(testDb.db.select().from(ledgerAllocation).all()).toHaveLength(allocsBefore);
    } finally {
      fixture.cleanup();
    }
  });

  it("validates UPI reference, rejects duplicate UPI refs (payments and bill tenders), and requires cheque details", async () => {
    const fixture = await setupPaymentsFixture();
    try {
      const { payments, partyA, actor, testDb, createCreditBill } = fixture;
      createCreditBill(partyA.id, 5000, "2026-04-01");

      // UPI without reference -> REFERENCE_REQUIRED
      expect(() =>
        payments.receive(
          {
            clientPaymentId: randomUUID(),
            partyId: partyA.id,
            mode: "upi",
            amountPaise: 100_000,
          },
          actor,
        ),
      ).toThrowError(expect.objectContaining({ code: "REFERENCE_REQUIRED" }));

      // Valid UPI payment
      payments.receive(
        {
          clientPaymentId: randomUUID(),
          partyId: partyA.id,
          mode: "upi",
          amountPaise: 100_000,
          reference: "UTR-445566",
        },
        actor,
      );

      // Duplicate UPI reference from payment -> DUPLICATE_REFERENCE
      expect(() =>
        payments.receive(
          {
            clientPaymentId: randomUUID(),
            partyId: partyA.id,
            mode: "upi",
            amountPaise: 50_000,
            reference: "UTR-445566",
          },
          actor,
        ),
      ).toThrowError(expect.objectContaining({ code: "DUPLICATE_REFERENCE" }));

      // Duplicate UPI reference from bill_tender (once 003 adds bill_tender.reference) -> DUPLICATE_REFERENCE
      const savedBill = createCreditBill(partyA.id, 500, "2026-04-02");
      testDb.sqlite.exec(`ALTER TABLE bill_tender ADD COLUMN reference TEXT`);
      testDb.sqlite
        .prepare(
          `INSERT INTO bill_tender (
             id, business_id, shop_id, created_at, updated_at, bill_id, mode, amount_paise, status, reference
           ) VALUES (?, ?, ?, ?, ?, ?, 'upi', 50000, 'label', 'UTR-BILL-999')`,
        )
        .run(
          randomUUID(),
          testDb.ctx.businessId,
          testDb.ctx.shopId,
          Date.now(),
          Date.now(),
          savedBill.id,
        );
      expect(() =>
        payments.receive(
          {
            clientPaymentId: randomUUID(),
            partyId: partyA.id,
            mode: "upi",
            amountPaise: 50_000,
            reference: "UTR-BILL-999",
          },
          actor,
        ),
      ).toThrowError(expect.objectContaining({ code: "DUPLICATE_REFERENCE" }));

      // Cheque missing details -> CHEQUE_DETAILS_REQUIRED
      expect(() =>
        payments.receive(
          {
            clientPaymentId: randomUUID(),
            partyId: partyA.id,
            mode: "cheque",
            amountPaise: 100_000,
            cheque: { number: "123456", bank: "", date: "2026-06-15" },
          },
          actor,
        ),
      ).toThrowError(expect.objectContaining({ code: "CHEQUE_DETAILS_REQUIRED" }));

      // Valid cheque saves cleanly
      const chequeRes = payments.receive(
        {
          clientPaymentId: randomUUID(),
          partyId: partyA.id,
          mode: "cheque",
          amountPaise: 100_000,
          cheque: { number: "123456", bank: "HDFC Bank", date: "2026-06-20" },
        },
        actor,
      );
      expect(chequeRes.payment.chequeNo).toBe("123456");
      expect(chequeRes.payment.chequeBank).toBe("HDFC Bank");
    } finally {
      fixture.cleanup();
    }
  });

  it("reverses a payment with payment_reverse and negative allocations, prints and shares receipt", async () => {
    const fixture = await setupPaymentsFixture();
    try {
      const { payments, partyA, actor, createCreditBill, guard, printedHtml } = fixture;
      createCreditBill(partyA.id, 3000, "2026-04-01");

      const received = payments.receive(
        {
          clientPaymentId: randomUUID(),
          partyId: partyA.id,
          mode: "cash",
          amountPaise: 200_000,
        },
        actor,
      );

      // Print receipt
      const printed = await payments.printReceipt(received.payment.id);
      expect(printed.printed).toBe(true);
      expect(printedHtml[0]).toContain(received.payment.receiptNo);
      expect(printedHtml[0]).toContain("background: #fff");

      // Share receipt produces PDF and wa.me/91... link
      const shared = await payments.shareReceipt(received.payment.id, actor);
      expect(fs.existsSync(shared.pdfPath)).toBe(true);
      expect(shared.whatsappUrl).toContain("https://wa.me/919876543210?text=");
      expect(shared.whatsappUrl).toContain(encodeURIComponent(received.payment.receiptNo));

      // Reverse requires note
      expect(() =>
        payments.reverse({ paymentId: received.payment.id, note: "  " }, actor),
      ).toThrowError(expect.objectContaining({ code: "NOTE_REQUIRED" }));

      // Reverse restores open balance
      const reversed = payments.reverse(
        { paymentId: received.payment.id, note: "Wrong party entered" },
        actor,
      );
      expect(reversed.entry.entryType).toBe("payment_reverse");
      expect(reversed.entry.amountPaise).toBe(200_000);
      expect(reversed.entry.runningBalancePaise).toBe(300_000);
      expect(reversed.allocations).toHaveLength(1);
      expect(reversed.allocations[0]!.amountPaise).toBe(-200_000);

      // Second reversal rejected
      expect(() =>
        payments.reverse({ paymentId: received.payment.id, note: "Again" }, actor),
      ).toThrowError(expect.objectContaining({ code: "ALREADY_REVERSED" }));

      expect(guard.ledger.verify().mismatches).toHaveLength(0);
    } finally {
      fixture.cleanup();
    }
  });
});
