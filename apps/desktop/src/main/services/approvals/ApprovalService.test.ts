import { APPROVAL_KINDS, type ApprovalKind } from "@shopos/core";
import { createTestDb } from "../../../../tests/helpers/testDb";
import { AuditService } from "../audit/AuditService";
import { SessionManager } from "../../session/SessionManager";
import { SessionRepository } from "../../repositories/SessionRepository";
import { ApprovalService } from "./ApprovalService";

async function createApprovalFixture() {
  const { db, ctx, sqlite } = createTestDb();
  sqlite.exec(`insert into app_user(id,business_id,shop_id,created_at,updated_at,name,role_id,pin_hash)
select code,business_id,shop_id,0,0,label,id,'pin-' || code from app_role`);
  let nowMs = 1_000_000;
  const verifyPin = async (pin: string, hash: string) => hash === `pin-${pin}`;
  const session = new SessionManager(new SessionRepository(db, ctx), () => nowMs, verifyPin);
  const audit = new AuditService(db, ctx, () => nowMs);
  const approvals = new ApprovalService(db, ctx, session, {
    audit,
    now: () => nowMs,
    verifyPin,
  });
  await session.signIn("counter", "counter");
  return {
    db,
    sqlite,
    session,
    approvals,
    advanceMs: (deltaMs: number) => {
      nowMs += deltaMs;
    },
  };
}

describe("ApprovalService (T029, T059)", () => {
  it("requests, approves by owner PIN, consumes once, and blocks wrong subject/amount/actor/reuse", async () => {
    const { db, sqlite, session, approvals } = await createApprovalFixture();
    try {
      const requested = approvals.request({
        kind: "below_cost",
        subjectType: "bill_line",
        subjectId: "line-1",
        subjectFingerprint: "fp-item-a",
        amountPaise: 9000,
        detail: { item: "Primer", pricePaise: 9000, costPaise: 10000 },
      });
      expect(requested.status).toBe("requested");
      expect(requested.expiresAt).toBe(requested.requestedAt + 120_000);

      // Wrong PIN refused.
      await expect(
        approvals.decideAtCounter({
          approvalId: requested.id,
          approverUserId: "owner",
          pin: "wrong",
          decision: "approve",
        }),
      ).rejects.toMatchObject({ code: "WRONG_PIN" });

      // Requester cannot self-approve.
      await expect(
        approvals.decideAtCounter({
          approvalId: requested.id,
          approverUserId: "counter",
          pin: "counter",
          decision: "approve",
        }),
      ).rejects.toMatchObject({ code: "SELF_APPROVAL" });

      // Owner approves at counter.
      const approved = await approvals.decideAtCounter({
        approvalId: requested.id,
        approverUserId: "owner",
        pin: "owner",
        decision: "approve",
      });
      expect(approved.status).toBe("approved");
      expect(approved.decidedBy).toBe("owner");

      // Second decision is ignored and logged.
      await expect(
        approvals.decideAtCounter({
          approvalId: requested.id,
          approverUserId: "owner",
          pin: "owner",
          decision: "reject",
          reason: "Too late",
        }),
      ).rejects.toMatchObject({ code: "ALREADY_DECIDED" });
      expect(
        sqlite
          .prepare("select count(*) from audit_log where action = 'approval.decision_ignored'")
          .pluck()
          .get(),
      ).toBe(1);

      // Approver cannot consume in their own session; mismatched subject/amount/fingerprint fails.
      const badCases = [
        { actingUserId: "owner" },
        { subjectId: "line-2" },
        { amountPaise: 9500 },
        { subjectFingerprint: "fp-item-b" },
      ];
      for (const patch of badCases) {
        expect(() =>
          db.transaction((tx) =>
            approvals.consume(tx, requested.id, {
              kind: "below_cost",
              subjectType: "bill_line",
              subjectId: "line-1",
              subjectFingerprint: "fp-item-a",
              amountPaise: 9000,
              actingUserId: "counter",
              consumedByType: "bill",
              consumedById: "bill-1",
              ...patch,
            }),
          ),
        ).toThrowError(expect.objectContaining({ code: "APPROVAL_INVALID" }));
      }

      // Valid consume succeeds once; second consume fails.
      const consumed = db.transaction((tx) =>
        approvals.consume(tx, requested.id, {
          kind: "below_cost",
          subjectType: "bill_line",
          subjectId: "line-1",
          subjectFingerprint: "fp-item-a",
          amountPaise: 9000,
          actingUserId: "counter",
          consumedByType: "bill",
          consumedById: "bill-1",
        }),
      );
      expect(consumed.status).toBe("consumed");
      expect(() =>
        db.transaction((tx) =>
          approvals.consume(tx, requested.id, {
            kind: "below_cost",
            subjectType: "bill_line",
            subjectId: "line-1",
            subjectFingerprint: "fp-item-a",
            amountPaise: 9000,
            actingUserId: "counter",
            consumedByType: "bill",
            consumedById: "bill-2",
          }),
        ),
      ).toThrowError(expect.objectContaining({ code: "APPROVAL_INVALID" }));

      expect(session.current().user?.id).toBe("counter");
    } finally {
      sqlite.close();
    }
  });

  it("rejects with required reason and expires requests and approvals at 2 minutes", async () => {
    const { db, sqlite, approvals, advanceMs } = await createApprovalFixture();
    try {
      const toReject = approvals.request({
        kind: "below_cost",
        subjectType: "bill_line",
        subjectId: "line-r",
        amountPaise: 8000,
        detail: { item: "Putty" },
      });
      await expect(
        approvals.decideAtCounter({
          approvalId: toReject.id,
          approverUserId: "owner",
          pin: "owner",
          decision: "reject",
          reason: "  ",
        }),
      ).rejects.toMatchObject({ code: "REASON_REQUIRED" });

      const rejected = await approvals.decideAtCounter({
        approvalId: toReject.id,
        approverUserId: "owner",
        pin: "owner",
        decision: "reject",
        reason: "Price too low",
      });
      expect(rejected.status).toBe("rejected");
      expect(rejected.reason).toBe("Price too low");

      const expiringRequest = approvals.request({
        kind: "over_discount",
        subjectType: "draft_bill",
        subjectId: "draft-1",
        amountPaise: 5000,
        detail: { discountPaise: 5000 },
      });
      const expiringApproval = approvals.request({
        kind: "cancel",
        subjectType: "bill",
        subjectId: "bill-9",
        detail: { billNo: "C1/26-27/000009" },
      });
      await approvals.decideAtCounter({
        approvalId: expiringApproval.id,
        approverUserId: "owner",
        pin: "owner",
        decision: "approve",
      });

      advanceMs(120_000);
      await expect(
        approvals.decideAtCounter({
          approvalId: expiringRequest.id,
          approverUserId: "owner",
          pin: "owner",
          decision: "approve",
        }),
      ).rejects.toMatchObject({ code: "EXPIRED" });

      expect(() =>
        db.transaction((tx) =>
          approvals.consume(tx, expiringApproval.id, {
            kind: "cancel",
            subjectType: "bill",
            subjectId: "bill-9",
            actingUserId: "counter",
            consumedByType: "bill",
            consumedById: "bill-9",
          }),
        ),
      ).toThrowError(expect.objectContaining({ code: "APPROVAL_INVALID" }));
    } finally {
      sqlite.close();
    }
  });

  it("enforces manager delegation only for delegated kinds and blocks manager self-approval", async () => {
    const { sqlite, session, approvals } = await createApprovalFixture();
    try {
      sqlite.exec(`update shop_profile set manager_delegated_kinds='["cancel"]'`);

      // Counter requests cancel -> Manager with delegated cancel can approve.
      const counterCancel = approvals.request({
        kind: "cancel",
        subjectType: "bill",
        subjectId: "bill-10",
        detail: { billNo: "C1/26-27/000010" },
      });
      const approvedByManager = await approvals.decideAtCounter({
        approvalId: counterCancel.id,
        approverUserId: "manager",
        pin: "manager",
        decision: "approve",
      });
      expect(approvedByManager.decidedBy).toBe("manager");

      // Counter requests below_cost (not delegated) -> Manager cannot approve.
      const counterBelowCost = approvals.request({
        kind: "below_cost",
        subjectType: "bill_line",
        subjectId: "line-10",
        amountPaise: 5000,
        detail: { item: "Pipe" },
      });
      await expect(
        approvals.decideAtCounter({
          approvalId: counterBelowCost.id,
          approverUserId: "manager",
          pin: "manager",
          decision: "approve",
        }),
      ).rejects.toMatchObject({ code: "NOT_ALLOWED_TO_APPROVE" });

      // Manager requests their own cancel -> cannot self-approve even when delegated cancel.
      await session.signIn("manager", "manager");
      const managerCancel = approvals.request({
        kind: "cancel",
        subjectType: "bill",
        subjectId: "bill-11",
        detail: { billNo: "C1/26-27/000011" },
      });
      await expect(
        approvals.decideAtCounter({
          approvalId: managerCancel.id,
          approverUserId: "manager",
          pin: "manager",
          decision: "approve",
        }),
      ).rejects.toMatchObject({ code: "SELF_APPROVAL" });
    } finally {
      sqlite.close();
    }
  });

  it("verifies every risky approval kind against the on-device decision and expiry contract (FR-003, T059)", async () => {
    const { sqlite, approvals, advanceMs } = await createApprovalFixture();
    try {
      for (const kind of APPROVAL_KINDS as readonly ApprovalKind[]) {
        const created = approvals.request({
          kind,
          subjectType: "test_subject",
          subjectId: `sub-${kind}`,
          amountPaise: 1000,
          detail: { kind },
        });
        expect(created.expiresAt - created.requestedAt).toBe(120_000);
        const decided = await approvals.decideAtCounter({
          approvalId: created.id,
          approverUserId: "owner",
          pin: "owner",
          decision: "approve",
        });
        expect(decided.status).toBe("approved");
      }
      expect(approvals.list({ status: "approved" })).toHaveLength(APPROVAL_KINDS.length);

      const expiredSample = approvals.request({
        kind: "edit_after_save",
        subjectType: "bill",
        subjectId: "bill-edit-1",
        detail: { note: "post-save edit" },
      });
      advanceMs(120_000);
      expect(approvals.get(expiredSample.id).status).toBe("expired");
    } finally {
      sqlite.close();
    }
  });
});
