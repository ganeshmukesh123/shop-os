import {
  canTransition,
  CoreError,
  lockoutMs,
  type ApprovalKind,
  type IApprovalDecisionInput,
  type IApprovalListInput,
  type IApprovalRecord,
  type IApprovalRequestInput,
  type RoleCode,
} from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { ApprovalRepository } from "../../repositories/ApprovalRepository";
import { SessionRepository } from "../../repositories/SessionRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import type { SessionManager } from "../../session/SessionManager";
import { verifyPin } from "../../session/pinHasher";
import type { IAuditPort } from "../audit/AuditService";

const APPROVAL_TTL_MS = 120_000;

export interface IConsumeApprovalInput {
  kind: ApprovalKind;
  subjectType: string;
  subjectId: string;
  amountPaise?: number | null;
  subjectFingerprint?: string;
  actingUserId: string;
  consumedByType: string;
  consumedById: string;
}

export interface IApprovalPort {
  consume(tx: Handle, approvalId: string, input: IConsumeApprovalInput): IApprovalRecord;
}

interface IApprovalServiceOptions {
  audit: IAuditPort;
  now?: () => number;
  verifyPin?: (pin: string, hash: string) => Promise<boolean>;
}

function matchesConsumption(record: IApprovalRecord, input: IConsumeApprovalInput): boolean {
  const expectedAmount = input.amountPaise ?? null;
  const fingerprintMatches =
    input.subjectFingerprint === undefined ||
    record.subjectFingerprint === input.subjectFingerprint;
  return (
    record.kind === input.kind &&
    record.subjectType === input.subjectType &&
    record.subjectId === input.subjectId &&
    record.amountPaise === expectedAmount &&
    fingerprintMatches
  );
}

export class ApprovalService implements IApprovalPort {
  private readonly audit: IAuditPort;
  private readonly now: () => number;
  private readonly checkPin: (pin: string, hash: string) => Promise<boolean>;
  private readonly busyUsers = new Set<string>();

  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly session: SessionManager,
    options: IApprovalServiceOptions,
  ) {
    this.audit = options.audit;
    this.now = options.now ?? Date.now;
    this.checkPin = options.verifyPin ?? verifyPin;
  }

  private requireActor() {
    const state = this.session.current();
    if (!state.user) throw new CoreError("NOT_SIGNED_IN", "Sign in first.");
    if (state.isLocked) throw new CoreError("SESSION_LOCKED", "Unlock the counter.");
    return state.user;
  }

  request(input: IApprovalRequestInput): IApprovalRecord {
    const actor = this.requireActor();
    const requestedAt = this.now();
    const expiresAt = requestedAt + APPROVAL_TTL_MS;
    return this.db.transaction((tx) => {
      const repo = new ApprovalRepository(tx, this.ctx);
      const record = repo.insert({
        kind: input.kind,
        subjectType: input.subjectType,
        subjectId: input.subjectId,
        subjectFingerprint: input.subjectFingerprint ?? "",
        amountPaise: input.amountPaise ?? null,
        detailJson: JSON.stringify(input.detail),
        requestedBy: actor.id,
        requestedAt,
        expiresAt,
      });
      this.audit.record(tx, {
        action: "approval.request",
        userId: actor.id,
        entityType: "approval_request",
        entityId: record.id,
        afterJson: JSON.stringify({
          kind: record.kind,
          subjectType: record.subjectType,
          subjectId: record.subjectId,
          amountPaise: record.amountPaise,
        }),
      });
      return record;
    });
  }

  get(approvalId: string): IApprovalRecord {
    this.requireActor();
    const repo = new ApprovalRepository(this.db, this.ctx);
    const record = repo.get(approvalId);
    if (!record) throw new CoreError("NOT_FOUND", "Approval request not found.");
    return this.withEffectiveStatus(record);
  }

  list(filter: IApprovalListInput = {}): IApprovalRecord[] {
    this.requireActor();
    return new ApprovalRepository(this.db, this.ctx)
      .list(filter)
      .map((record) => this.withEffectiveStatus(record));
  }

  isAdmissibleForGuard(approvalId: string, kind: ApprovalKind, actingUserId: string): boolean {
    const record = new ApprovalRepository(this.db, this.ctx).get(approvalId);
    if (!record) return false;
    return (
      record.status === "approved" &&
      record.kind === kind &&
      record.requestedBy === actingUserId &&
      this.now() < record.expiresAt
    );
  }

  async decideAtCounter(input: IApprovalDecisionInput): Promise<IApprovalRecord> {
    this.requireActor();
    const approver = await this.authenticateApprover(input.approverUserId, input.pin);
    const outcome = this.db.transaction((tx) => this.applyDecision(tx, input, approver));
    if (outcome.error) throw outcome.error;
    return outcome.record;
  }

  consume(tx: Handle, approvalId: string, input: IConsumeApprovalInput): IApprovalRecord {
    const repo = new ApprovalRepository(tx, this.ctx);
    const record = repo.get(approvalId);
    const currentNow = this.now();
    const canConsume =
      record !== undefined &&
      record.status === "approved" &&
      matchesConsumption(record, input) &&
      canTransition(
        {
          status: record.status,
          requestedAt: record.requestedAt,
          requesterId: record.requestedBy,
          kind: record.kind,
        },
        "consumed",
        currentNow,
        { id: input.actingUserId, role: "counter" },
      );
    if (!canConsume || !record) {
      throw new CoreError("APPROVAL_INVALID", "Approval is invalid, expired, or already used.");
    }
    const consumed = repo.consume(approvalId, {
      consumedByType: input.consumedByType,
      consumedById: input.consumedById,
      consumedAt: currentNow,
    });
    this.audit.record(tx, {
      action: "approval.consume",
      userId: input.actingUserId,
      entityType: "approval_request",
      entityId: consumed.id,
      beforeJson: JSON.stringify({ status: "approved" }),
      afterJson: JSON.stringify({
        status: "consumed",
        consumedByType: input.consumedByType,
        consumedById: input.consumedById,
      }),
    });
    return consumed;
  }

  private withEffectiveStatus(record: IApprovalRecord): IApprovalRecord {
    const isPastDeadline =
      (record.status === "requested" || record.status === "approved") &&
      this.now() >= record.expiresAt;
    return isPastDeadline ? { ...record, status: "expired" } : record;
  }

  private async authenticateApprover(
    approverUserId: string,
    pin: string,
  ): Promise<{ id: string; role: RoleCode }> {
    if (this.busyUsers.has(approverUserId)) {
      throw new CoreError("AUTH_BUSY", "PIN check already in progress.");
    }
    this.busyUsers.add(approverUserId);
    try {
      const users = new SessionRepository(this.db, this.ctx);
      const found = users.find(approverUserId);
      if (!found || !found.active) {
        throw new CoreError("USER_INACTIVE", "Approver account is inactive or missing.");
      }
      const currentNow = this.now();
      if (found.until !== null && found.until > currentNow) {
        throw new CoreError("USER_LOCKED", "Approver account is temporarily locked.", {
          until: found.until,
        });
      }
      const isPinValid = await this.checkPin(pin, found.pinHash);
      if (!isPinValid) {
        const failed = found.failed + 1;
        const waitMs = lockoutMs(failed);
        const until = waitMs > 0 ? currentNow + waitMs : null;
        users.record(approverUserId, { failed, until, now: currentNow }, (tx) => {
          this.audit.record(tx, {
            action: until ? "pin.locked" : "pin.failed",
            userId: approverUserId,
            entityType: "app_user",
            entityId: approverUserId,
          });
        });
        if (until) {
          throw new CoreError("USER_LOCKED", "Too many wrong PINs.", { until });
        }
        throw new CoreError("WRONG_PIN", "Incorrect PIN.", {
          attemptsLeft: Math.max(0, 5 - failed),
        });
      }
      if (found.failed > 0 || found.until !== null) {
        users.record(approverUserId, { failed: 0, until: null, now: currentNow }, () => {});
      }
      return { id: found.id, role: found.role as RoleCode };
    } finally {
      this.busyUsers.delete(approverUserId);
    }
  }

  private applyDecision(
    tx: Handle,
    input: IApprovalDecisionInput,
    approver: { id: string; role: RoleCode },
  ): { record: IApprovalRecord; error?: undefined } | { record?: undefined; error: CoreError } {
    const repo = new ApprovalRepository(tx, this.ctx);
    const record = repo.get(input.approvalId);
    if (!record) return { error: new CoreError("NOT_FOUND", "Approval request not found.") };
    const currentNow = this.now();
    const isAlreadyDecided =
      record.status === "approved" || record.status === "rejected" || record.status === "consumed";
    if (isAlreadyDecided) {
      this.audit.record(tx, {
        action: "approval.decision_ignored",
        userId: approver.id,
        entityType: "approval_request",
        entityId: record.id,
        afterJson: JSON.stringify({
          attemptedDecision: input.decision,
          currentStatus: record.status,
        }),
      });
      return {
        error: new CoreError("ALREADY_DECIDED", "This approval request was already decided."),
      };
    }
    if (record.status === "expired" || currentNow >= record.expiresAt) {
      if (record.status === "requested") repo.markExpired(record.id, currentNow);
      return { error: new CoreError("EXPIRED", "Approval request expired.") };
    }
    if (approver.id === record.requestedBy) {
      return { error: new CoreError("SELF_APPROVAL", "You cannot approve your own request.") };
    }
    const targetStatus = input.decision === "approve" ? "approved" : "rejected";
    const delegated = new SettingsRepository(tx, this.ctx).get().managerDelegatedKinds ?? [];
    const allowed = canTransition(
      {
        status: record.status,
        requestedAt: record.requestedAt,
        requesterId: record.requestedBy,
        kind: record.kind,
      },
      targetStatus,
      currentNow,
      { id: approver.id, role: approver.role, delegated },
    );
    if (!allowed) {
      return {
        error: new CoreError(
          "NOT_ALLOWED_TO_APPROVE",
          "This user cannot decide this approval kind.",
        ),
      };
    }
    const trimmedReason = input.reason?.trim() || null;
    if (targetStatus === "rejected" && !trimmedReason) {
      return {
        error: new CoreError("REASON_REQUIRED", "Enter a reason for rejecting this request."),
      };
    }
    const decided = repo.decide(record.id, {
      status: targetStatus,
      decidedBy: approver.id,
      decidedAt: currentNow,
      decisionMode: "pin",
      reason: trimmedReason,
    });
    this.audit.record(tx, {
      action: "approval.decide",
      userId: approver.id,
      entityType: "approval_request",
      entityId: decided.id,
      beforeJson: JSON.stringify({ status: "requested" }),
      afterJson: JSON.stringify({ status: decided.status, decidedBy: approver.id }),
      reason: trimmedReason,
    });
    return { record: decided };
  }
}
