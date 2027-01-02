import { CoreError } from "@shopos/core";
import { CommandGuard } from "../../src/main/ipc/guard";
import { createTestDb } from "../helpers/testDb";

describe("ledger.adjust (T018, T020)", () => {
  it("requires a note and an approval, then writes one adjustment entry and updates balance", async () => {
    const testDb = createTestDb();
    try {
      const guard = new CommandGuard(testDb.db, testDb.ctx, true);
      const owner = await guard.ownerAccess.setupOwner({ name: "Owner", pin: "4826" });
      await guard.session.signIn(owner.user.id, "4826");
      const manager = await guard.userAdmin.create({
        name: "Manager",
        role: "manager",
        pin: "2222",
      });
      const party = guard.parties.create({
        type: "contractor",
        name: "Sharma Builders",
        phones: [{ phone: "9876543210", isPrimary: true }],
        creditLimitPaise: 5_000_000,
        creditDays: 30,
      }).party;

      await guard.session.signIn(manager.id, "2222");
      const actor = { userId: manager.id, approvals: guard.approvals, audit: guard.audit };

      // Empty note -> NOTE_REQUIRED
      let noteErr: unknown;
      try {
        guard.ledger.adjust({ partyId: party.id, amountPaise: 4_500_000, note: "   " }, actor);
      } catch (error) {
        noteErr = error;
      }
      expect(noteErr).toBeInstanceOf(CoreError);
      expect((noteErr as CoreError).code).toBe("NOTE_REQUIRED");

      // Missing approval -> APPROVAL_REQUIRED
      let approvalErr: unknown;
      try {
        guard.ledger.adjust(
          { partyId: party.id, amountPaise: 4_500_000, note: "Opening balance correction" },
          actor,
        );
      } catch (error) {
        approvalErr = error;
      }
      expect(approvalErr).toBeInstanceOf(CoreError);
      expect((approvalErr as CoreError).code).toBe("APPROVAL_REQUIRED");

      // Owner approves -> adjustment posts cleanly.
      const req = guard.approvals.request({
        kind: "over_credit",
        subjectType: "party",
        subjectId: party.id,
        amountPaise: 4_500_000,
        detail: { note: "Opening balance correction" },
      });
      await guard.approvals.decideAtCounter({
        approvalId: req.id,
        approverUserId: owner.user.id,
        pin: "4826",
        decision: "approve",
      });

      const posted = guard.ledger.adjust(
        {
          partyId: party.id,
          amountPaise: 4_500_000,
          note: "Opening balance correction",
          approvalId: req.id,
        },
        actor,
      );
      expect(posted.entry.entryType).toBe("adjustment");
      expect(posted.entry.amountPaise).toBe(4_500_000);
      expect(posted.entry.runningBalancePaise).toBe(4_500_000);
      expect(guard.ledger.list({ partyId: party.id }).closingPaise).toBe(4_500_000);
    } finally {
      testDb.sqlite.close();
    }
  });
});
