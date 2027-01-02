import {
  businessDateOf,
  cashVariance,
  CoreError,
  countTotal,
  expectedCash,
  type CashEntryKind,
  type ICashEntry,
  type ICashSession,
} from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { CashRepository } from "../../repositories/CashRepository";
import type { SessionManager } from "../../session/SessionManager";
import type { IAuditPort } from "../audit/AuditService";

export interface ICashRecordInput {
  kind: CashEntryKind;
  amountPaise: number;
  docType: string;
  docId: string;
  userId: string;
}

export interface ICashPort {
  record(tx: Handle, input: ICashRecordInput): ICashEntry;
}

interface ICashServiceOptions {
  audit: IAuditPort;
  now?: () => number;
}

export class CashService implements ICashPort {
  private readonly audit: IAuditPort;
  private readonly now: () => number;

  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly session: SessionManager,
    options: ICashServiceOptions,
  ) {
    this.audit = options.audit;
    this.now = options.now ?? Date.now;
  }

  private requireActor() {
    const state = this.session.current();
    if (!state.user) throw new CoreError("NOT_SIGNED_IN", "Sign in first.");
    if (state.isLocked) throw new CoreError("SESSION_LOCKED", "Unlock the counter.");
    return state.user;
  }

  open(openingFloatPaise: number): { session: ICashSession } {
    const actor = this.requireActor();
    if (!Number.isSafeInteger(openingFloatPaise) || openingFloatPaise < 0) {
      throw new CoreError("INVALID_AMOUNT", "Opening float must be a non-negative integer paise.");
    }
    const nowMs = this.now();
    return this.db.transaction((tx) => {
      const repo = new CashRepository(tx, this.ctx);
      const settings = repo.getCashSettings();
      if (repo.getActiveSession(settings.counterCode)) {
        throw new CoreError("SESSION_ALREADY_OPEN", "A cash session is already open.");
      }
      const businessDate = businessDateOf(nowMs, settings.timeZone);
      const sessionNo = repo.nextSessionNo(settings.counterCode, businessDate);
      const opened = repo.insertSession({
        counterCode: settings.counterCode,
        businessDate,
        sessionNo,
        openingFloatPaise,
        openedBy: actor.id,
        openedAt: nowMs,
      });
      repo.insertEntry({
        sessionId: opened.id,
        kind: "opening_float",
        amountPaise: openingFloatPaise,
        userId: actor.id,
        occurredAt: nowMs,
      });
      this.audit.record(tx, {
        action: "cash.open",
        userId: actor.id,
        entityType: "cash_session",
        entityId: opened.id,
        afterJson: JSON.stringify({
          openingFloatPaise,
          businessDate,
          sessionNo,
          implicit: false,
        }),
      });
      return { session: opened };
    });
  }

  current(): {
    session: ICashSession;
    expectedPaise: number;
    entries: ICashEntry[];
    denominationsPaise: number[];
  } {
    this.requireActor();
    const repo = new CashRepository(this.db, this.ctx);
    const settings = repo.getCashSettings();
    const active = repo.getActiveSession(settings.counterCode);
    if (!active) throw new CoreError("NO_OPEN_SESSION", "No open cash session.");
    const entries = repo.listEntries(active.id);
    return {
      session: active,
      expectedPaise: expectedCash(entries),
      entries,
      denominationsPaise: settings.denominationsPaise,
    };
  }

  cashOut(input: { kind: "expense" | "drop"; amountPaise: number; note: string }): {
    entry: ICashEntry;
  } {
    const actor = this.requireActor();
    const note = input.note.trim();
    if (!note) throw new CoreError("NOTE_REQUIRED", "Enter a note for cash out.");
    if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) {
      throw new CoreError("INVALID_AMOUNT", "Amount must be greater than zero.");
    }
    const entryKind: CashEntryKind = input.kind === "expense" ? "cash_expense" : "cash_drop";
    const nowMs = this.now();
    return this.db.transaction((tx) => {
      const repo = new CashRepository(tx, this.ctx);
      const settings = repo.getCashSettings();
      const active = repo.getActiveSession(settings.counterCode);
      if (!active || active.status !== "open") {
        throw new CoreError("NO_OPEN_SESSION", "Open a cash session first.");
      }
      const entry = repo.insertEntry({
        sessionId: active.id,
        kind: entryKind,
        amountPaise: -input.amountPaise,
        note,
        userId: actor.id,
        occurredAt: nowMs,
      });
      this.audit.record(tx, {
        action: `cash.${input.kind}`,
        userId: actor.id,
        entityType: "cash_entry",
        entityId: entry.id,
        afterJson: JSON.stringify({
          sessionId: active.id,
          kind: entryKind,
          amountPaise: entry.amountPaise,
        }),
        reason: note,
      });
      return { entry };
    });
  }

  cashIn(input: { amountPaise: number; note: string }): { entry: ICashEntry } {
    const actor = this.requireActor();
    const note = input.note.trim();
    if (!note) throw new CoreError("NOTE_REQUIRED", "Enter a note for cash in.");
    if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) {
      throw new CoreError("INVALID_AMOUNT", "Amount must be greater than zero.");
    }
    const nowMs = this.now();
    return this.db.transaction((tx) => {
      const repo = new CashRepository(tx, this.ctx);
      const settings = repo.getCashSettings();
      const active = repo.getActiveSession(settings.counterCode);
      if (!active || active.status !== "open") {
        throw new CoreError("NO_OPEN_SESSION", "Open a cash session first.");
      }
      const entry = repo.insertEntry({
        sessionId: active.id,
        kind: "cash_in_other",
        amountPaise: input.amountPaise,
        note,
        userId: actor.id,
        occurredAt: nowMs,
      });
      this.audit.record(tx, {
        action: "cash.in",
        userId: actor.id,
        entityType: "cash_entry",
        entityId: entry.id,
        afterJson: JSON.stringify({
          sessionId: active.id,
          kind: "cash_in_other",
          amountPaise: entry.amountPaise,
        }),
        reason: note,
      });
      return { entry };
    });
  }

  startCount(): { session: ICashSession } {
    const actor = this.requireActor();
    const nowMs = this.now();
    return this.db.transaction((tx) => {
      const repo = new CashRepository(tx, this.ctx);
      const settings = repo.getCashSettings();
      const active = repo.getActiveSession(settings.counterCode);
      if (!active || active.status !== "open") {
        throw new CoreError("NO_OPEN_SESSION", "No open cash session to count.");
      }
      const updated = repo.updateStatus(active.id, "counting", nowMs);
      this.audit.record(tx, {
        action: "cash.start_count",
        userId: actor.id,
        entityType: "cash_session",
        entityId: active.id,
        beforeJson: JSON.stringify({ status: "open" }),
        afterJson: JSON.stringify({ status: "counting" }),
      });
      return { session: updated };
    });
  }

  cancelCount(): { session: ICashSession } {
    const actor = this.requireActor();
    const nowMs = this.now();
    return this.db.transaction((tx) => {
      const repo = new CashRepository(tx, this.ctx);
      const settings = repo.getCashSettings();
      const active = repo.getActiveSession(settings.counterCode);
      if (!active || active.status !== "counting") {
        throw new CoreError("NO_OPEN_SESSION", "No cash count in progress.");
      }
      const updated = repo.updateStatus(active.id, "open", nowMs);
      this.audit.record(tx, {
        action: "cash.cancel_count",
        userId: actor.id,
        entityType: "cash_session",
        entityId: active.id,
        beforeJson: JSON.stringify({ status: "counting" }),
        afterJson: JSON.stringify({ status: "open" }),
      });
      return { session: updated };
    });
  }

  close(input: {
    denominations: Record<string, number>;
    declaredPaise?: number;
    varianceReason?: string;
  }): { session: ICashSession; variancePaise: number; alerted: boolean } {
    const actor = this.requireActor();
    const countedPaise = countTotal(input.denominations, input.declaredPaise);
    const nowMs = this.now();
    return this.db.transaction((tx) => {
      const repo = new CashRepository(tx, this.ctx);
      const settings = repo.getCashSettings();
      const active = repo.getActiveSession(settings.counterCode);
      if (!active) throw new CoreError("NO_OPEN_SESSION", "No active cash session to close.");
      const previousStatus = active.status;
      if (active.status === "open") {
        repo.updateStatus(active.id, "counting", nowMs);
      }
      const entries = repo.listEntries(active.id);
      const expectedPaise = expectedCash(entries);
      const variancePaise = cashVariance(expectedPaise, countedPaise);
      const trimmedReason = input.varianceReason?.trim() || null;
      if (variancePaise !== 0 && !trimmedReason) {
        throw new CoreError("REASON_REQUIRED", "Enter a reason for the cash difference.");
      }
      repo.insertCount(active.id, JSON.stringify(input.denominations), countedPaise, nowMs);
      const closed = repo.closeSession(active.id, {
        expectedPaise,
        countedPaise,
        variancePaise,
        varianceReason: trimmedReason,
        closedBy: actor.id,
        closedAt: nowMs,
      });
      const alerted = Math.abs(variancePaise) > settings.varianceAlertPaise;
      if (alerted) {
        repo.raiseDeviceException(
          "cash_variance",
          `Session ${closed.businessDate} #${closed.sessionNo}: variance ${variancePaise} paise`,
          nowMs,
        );
      }
      this.audit.record(tx, {
        action: "cash.close",
        userId: actor.id,
        entityType: "cash_session",
        entityId: closed.id,
        beforeJson: JSON.stringify({ status: previousStatus }),
        afterJson: JSON.stringify({
          status: "closed",
          expectedPaise,
          countedPaise,
          variancePaise,
          denominations: input.denominations,
          alerted,
        }),
        reason: trimmedReason,
      });
      return { session: closed, variancePaise, alerted };
    });
  }

  /** Called inside a bill/payment/return transaction; implicitly opens a 0-float session if none is open. */
  record(tx: Handle, input: ICashRecordInput): ICashEntry {
    const repo = new CashRepository(tx, this.ctx);
    const settings = repo.getCashSettings();
    const nowMs = this.now();
    let active = repo.getActiveSession(settings.counterCode);
    if (!active) {
      const businessDate = businessDateOf(nowMs, settings.timeZone);
      const sessionNo = repo.nextSessionNo(settings.counterCode, businessDate);
      active = repo.insertSession({
        counterCode: settings.counterCode,
        businessDate,
        sessionNo,
        openingFloatPaise: 0,
        openedBy: input.userId,
        openedAt: nowMs,
      });
      repo.insertEntry({
        sessionId: active.id,
        kind: "opening_float",
        amountPaise: 0,
        userId: input.userId,
        occurredAt: nowMs,
      });
      repo.raiseDeviceException(
        "cash_implicit_open",
        `Implicit zero-float session opened on ${businessDate} (#${sessionNo})`,
        nowMs,
      );
      this.audit.record(tx, {
        action: "cash.open",
        userId: input.userId,
        entityType: "cash_session",
        entityId: active.id,
        afterJson: JSON.stringify({
          openingFloatPaise: 0,
          businessDate,
          sessionNo,
          implicit: true,
        }),
      });
    } else if (active.status === "counting") {
      // Never block billing during a count: reopen implicitly so the cash movement commits.
      active = repo.updateStatus(active.id, "open", nowMs);
    }
    return repo.insertEntry({
      sessionId: active.id,
      kind: input.kind,
      amountPaise: input.amountPaise,
      docType: input.docType,
      docId: input.docId,
      userId: input.userId,
      occurredAt: nowMs,
    });
  }
}
