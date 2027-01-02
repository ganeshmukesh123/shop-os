import { CommandGuard } from "../../ipc/guard";
import { ReminderService } from "./ReminderService";
import { createTestDb } from "../../../../tests/helpers/testDb";

describe("ReminderService (T035, T036)", () => {
  it("lists only parties with open bills past their credit days, prepares reminders into reminder_log, and never blocks on withdrawn marketing consent", () => {
    const testDb = createTestDb();
    try {
      const guard = new CommandGuard(testDb.db, testDb.ctx, true);
      const service = new ReminderService(testDb.db, testDb.ctx, {
        ledger: guard.ledger,
        now: () => new Date("2026-06-15T10:00:00Z").getTime(),
      });

      // Party 1: creditDays 30, bill aged 45 days (15 days overdue), marketing consent withdrawn.
      const overdueParty = guard.parties.create({
        type: "contractor",
        name: "Sharma Builders",
        phones: [{ phone: "9876543210", isPrimary: true }],
        creditLimitPaise: 5_000_000,
        creditDays: 30,
        consent: { transactional: true, marketing: false },
      }).party;
      guard.parties.recordConsent({
        partyId: overdueParty.id,
        purpose: "marketing",
        granted: false,
        source: "party_page",
      });
      guard.ledger.postInTx(testDb.db, {
        partyId: overdueParty.id,
        entryType: "bill_credit",
        amountPaise: 350_000,
        businessDate: "2026-05-01",
      });

      // Party 2: creditDays 30, bill aged 10 days (not overdue yet).
      const withinLimitParty = guard.parties.create({
        type: "customer",
        name: "Gupta Hardware",
        phones: [{ phone: "9123456789", isPrimary: true }],
        creditLimitPaise: 5_000_000,
        creditDays: 30,
      }).party;
      guard.ledger.postInTx(testDb.db, {
        partyId: withinLimitParty.id,
        entryType: "bill_credit",
        amountPaise: 200_000,
        businessDate: "2026-06-05",
      });

      const listed = service.overdueList({ todayBusinessDate: "2026-06-15" });
      expect(listed.parties).toHaveLength(1);
      expect(listed.parties[0]!.partyId).toBe(overdueParty.id);
      expect(listed.parties[0]!.overduePaise).toBe(350_000);
      expect(listed.parties[0]!.maxDaysOverdue).toBe(15);

      // Prepare Hindi reminder -> succeeds despite marketing consent withdrawn, writes reminder_log row.
      const prepared = service.prepare({
        partyId: overdueParty.id,
        templateCode: "reminder_hi",
        todayBusinessDate: "2026-06-15",
      });
      expect(prepared.whatsappUrl.startsWith("https://wa.me/919876543210?text=")).toBe(true);
      expect(decodeURIComponent(prepared.whatsappUrl)).toContain("Sharma Builders");
      expect(decodeURIComponent(prepared.whatsappUrl)).toContain("₹3,500.00");
      expect(prepared.log.kind).toBe("reminder");
      expect(prepared.log.language).toBe("hi");
      expect(service.reminders.listLogs(overdueParty.id)).toHaveLength(1);
    } finally {
      testDb.sqlite.close();
    }
  });

  it("lists seeded EN/HI templates, saves custom templates, and rejects unknown placeholders", () => {
    const testDb = createTestDb();
    try {
      const guard = new CommandGuard(testDb.db, testDb.ctx, true);
      const service = new ReminderService(testDb.db, testDb.ctx, { ledger: guard.ledger });

      const initial = service.listTemplates();
      expect(initial.templates.map((row) => row.code)).toEqual(
        expect.arrayContaining(["reminder_en", "reminder_hi", "statement_en", "statement_hi"]),
      );

      // Unknown placeholder rejected with UNKNOWN_PLACEHOLDER
      expect(() =>
        service.saveTemplate({
          code: "reminder_en",
          kind: "reminder",
          language: "en",
          body: "Hi {name}, balance {unknown_key}",
        }),
      ).toThrowError(expect.objectContaining({ code: "UNKNOWN_PLACEHOLDER" }));

      // Valid template update succeeds
      const updated = service.saveTemplate({
        code: "reminder_en",
        kind: "reminder",
        language: "en",
        body: "Hello {name}, please pay {amount} to {shop_name}. {upi_id}",
      });
      expect(updated.templates.find((row) => row.code === "reminder_en")?.body).toContain(
        "Hello {name}",
      );
    } finally {
      testDb.sqlite.close();
    }
  });
});
