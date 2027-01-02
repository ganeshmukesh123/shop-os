import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import { CommandGuard } from "../../ipc/guard";
import type { IHtmlRenderer } from "../PrintService";
import { StatementService } from "./StatementService";
import { createTestDb } from "../../../../tests/helpers/testDb";

function setupStatementFixture() {
  const testDb = createTestDb();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-stmt-test-"));
  const guard = new CommandGuard(testDb.db, testDb.ctx, true);
  const renderedHtml: string[] = [];
  const stubRenderer: IHtmlRenderer = {
    async print() {
      return { success: true };
    },
    async toPdf(html) {
      renderedHtml.push(html);
      return Buffer.from(`%PDF-1.4\n${html}`, "utf8");
    },
  };

  const statements = new StatementService(testDb.db, testDb.ctx, {
    dataDir,
    htmlRenderer: stubRenderer,
    ledger: guard.ledger,
    now: () => new Date("2026-04-02T10:00:00Z").getTime(),
  });

  const party = guard.parties.create({
    type: "contractor",
    name: "Sharma Builders",
    phones: [{ phone: "98765 43210", isPrimary: true }],
    creditLimitPaise: 5_000_000,
    creditDays: 30,
  }).party;

  return {
    testDb,
    dataDir,
    guard,
    statements,
    party,
    renderedHtml,
    cleanup: () => {
      testDb.sqlite.close();
      fs.rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

describe("StatementService (T034, T036)", () => {
  it("builds a period statement with opening balance first, entries in order, right closing balance, and black-on-white HTML", async () => {
    const fixture = setupStatementFixture();
    try {
      const { guard, statements, party, testDb, renderedHtml } = fixture;

      // Entry before period (Dec 2025): ₹2,000 -> becomes opening balance for Jan-Mar 2026.
      guard.ledger.postInTx(testDb.db, {
        partyId: party.id,
        entryType: "bill_credit",
        amountPaise: 200_000,
        businessDate: "2025-12-20",
        note: "Old bill",
      });
      // Entries inside Jan 1 - Mar 31, 2026: +₹5,000 and -₹3,000 -> closing ₹4,000.
      guard.ledger.postInTx(testDb.db, {
        partyId: party.id,
        entryType: "bill_credit",
        amountPaise: 500_000,
        businessDate: "2026-01-15",
        note: "Jan bill",
      });
      guard.ledger.postInTx(testDb.db, {
        partyId: party.id,
        entryType: "payment",
        amountPaise: -300_000,
        businessDate: "2026-02-10",
        note: "Cash received",
      });
      // Entry after period (Apr 5, 2026): excluded from Jan-Mar statement.
      guard.ledger.postInTx(testDb.db, {
        partyId: party.id,
        entryType: "bill_credit",
        amountPaise: 100_000,
        businessDate: "2026-04-05",
        note: "Apr bill",
      });

      const built = await statements.build({
        partyId: party.id,
        from: "2026-01-01",
        to: "2026-03-31",
      });

      expect(built.statement.openingPaise).toBe(200_000);
      expect(built.statement.entries).toHaveLength(2);
      expect(built.statement.entries[0]!.runningBalancePaise).toBe(700_000);
      expect(built.statement.entries[1]!.runningBalancePaise).toBe(400_000);
      expect(built.statement.closingPaise).toBe(400_000);
      expect(fs.existsSync(built.pdfPath)).toBe(true);
      expect(renderedHtml[0]).toContain("Opening balance");
      expect(renderedHtml[0]).toContain("Closing balance");
      expect(renderedHtml[0]).toContain("background: #fff; color: #000;");
    } finally {
      fixture.cleanup();
    }
  });

  it("shares statement with 91XXXXXXXXXX WhatsApp URL, omits UPI with warning when VPA unset, and includes UPI link when VPA set", async () => {
    const fixture = setupStatementFixture();
    try {
      const { guard, statements, party, testDb } = fixture;
      guard.ledger.postInTx(testDb.db, {
        partyId: party.id,
        entryType: "bill_credit",
        amountPaise: 450_000,
        businessDate: "2026-02-15",
      });

      // Without UPI VPA -> omits UPI link and returns UPI_NOT_SET_UP warning.
      const withoutUpi = await statements.share({
        partyId: party.id,
        from: "2026-01-01",
        to: "2026-03-31",
      });
      expect(withoutUpi.whatsappUrl.startsWith("https://wa.me/919876543210?text=")).toBe(true);
      expect(decodeURIComponent(withoutUpi.whatsappUrl)).toContain("Sharma Builders");
      expect(decodeURIComponent(withoutUpi.whatsappUrl)).toContain("₹4,500.00");
      expect(decodeURIComponent(withoutUpi.whatsappUrl)).not.toContain("upi://pay");
      expect(withoutUpi.warnings).toEqual([expect.objectContaining({ code: "UPI_NOT_SET_UP" })]);
      expect(withoutUpi.log.kind).toBe("statement");
      expect(withoutUpi.log.amountPaise).toBe(450_000);

      // Configure shop UPI VPA -> includes upi://pay link and zero warnings.
      const settings = new SettingsRepository(testDb.db, testDb.ctx);
      settings.update({
        ...settings.get(),
        upiVpa: "myshop@okicici",
        upiPayeeName: "My Paint Shop",
      });

      const withUpi = await statements.share({
        partyId: party.id,
        from: "2026-01-01",
        to: "2026-03-31",
      });
      expect(withUpi.warnings).toHaveLength(0);
      expect(decodeURIComponent(withUpi.whatsappUrl)).toContain("upi://pay?");
      expect(decodeURIComponent(withUpi.whatsappUrl)).toContain("pa=myshop%40okicici");
    } finally {
      fixture.cleanup();
    }
  });

  it("refuses sharing when party has no phone number (NO_PHONE)", async () => {
    const fixture = setupStatementFixture();
    try {
      const { guard, statements } = fixture;
      const noPhoneParty = guard.parties.create({
        type: "customer",
        name: "Walk-in Credit",
        phones: [],
      }).party;

      await expect(
        statements.share({
          partyId: noPhoneParty.id,
          from: "2026-01-01",
          to: "2026-03-31",
        }),
      ).rejects.toMatchObject({ code: "NO_PHONE" });
    } finally {
      fixture.cleanup();
    }
  });
});
