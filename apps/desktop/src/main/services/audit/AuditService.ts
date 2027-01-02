import fs from "node:fs";
import { createHash } from "node:crypto";
import { setImmediate as yieldToCounter } from "node:timers/promises";
import {
  CoreError,
  hashAuditRow,
  type AuditPayload,
  type IAuditExportInput,
  type IAuditListInput,
  type IAuditVerifyResult,
} from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { AuditRepository } from "../../repositories/AuditRepository";

const sha256 = (message: string) => createHash("sha256").update(message).digest("hex");
const GENESIS = "0".repeat(64);
type AuditEvent = Pick<AuditPayload, "action" | "userId"> &
  Partial<Pick<AuditPayload, "entityType" | "entityId" | "beforeJson" | "afterJson" | "reason">>;
export interface IAuditPort {
  record(transaction: Handle, event: AuditEvent): void;
}

export class AuditService implements IAuditPort {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly now: () => number = Date.now,
  ) {}
  recordDirect(event: AuditEvent) {
    this.db.transaction((tx) => this.record(tx, event));
  }
  record(transaction: Handle, event: AuditEvent) {
    const store = new AuditRepository(transaction, this.ctx);
    const last = store.head();
    const prevHash = last?.rowHash ?? GENESIS;
    const payload = this.payload(event, (last?.seq ?? 0) + 1);
    store.append({ ...payload, prevHash, rowHash: hashAuditRow(prevHash, payload, sha256) });
    if (last && last.deviceTime - payload.deviceTime > 600000)
      store.alert("audit_clock", payload.deviceId, payload.seq, payload.deviceTime);
  }

  private payload(event: AuditEvent, seq: number): AuditPayload {
    return {
      deviceId: this.ctx.deviceId,
      seq: seq,
      deviceTime: this.now(),
      serverTime: null,
      action: event.action,
      userId: event.userId,
      entityId: event.entityId ?? null,
      entityType: event.entityType ?? null,
      beforeJson: event.beforeJson ?? null,
      afterJson: event.afterJson ?? null,
      reason: event.reason ?? null,
    };
  }
  async verify(stopped: () => boolean = () => false) {
    const store = new AuditRepository(this.db, this.ctx);
    let first: { deviceId: string; seq: number } | null = null;
    for (const head of store.heads()) {
      const failure = await this.scan(head.deviceId, head.end ?? 0, stopped);
      if (stopped()) return null;
      if (failure) {
        this.db.transaction((tx) =>
          new AuditRepository(tx, this.ctx).alert(
            "audit_chain",
            head.deviceId,
            failure,
            this.now(),
          ),
        );
        first ??= { deviceId: head.deviceId, seq: failure };
      }
    }
    return first;
  }

  list(filter: IAuditListInput) {
    return new AuditRepository(this.db, this.ctx).list(filter);
  }

  async verifySummary(): Promise<IAuditVerifyResult> {
    const repo = new AuditRepository(this.db, this.ctx);
    const checked = repo.totalCount();
    const broken = await this.verify();
    return broken ? { checked, brokenAtSeq: broken.seq } : { checked };
  }

  exportLog(input: IAuditExportInput, userId: string): { filePath: string } {
    const { entries } = this.list({
      from: input.from,
      to: input.to,
      limit: 100_000,
      offset: 0,
    });
    try {
      fs.writeFileSync(
        input.filePath,
        JSON.stringify({ exportedAt: this.now(), entries }, null, 2),
      );
    } catch (writeError) {
      throw new CoreError(
        "WRITE_FAILED",
        writeError instanceof Error ? writeError.message : "Could not write audit export file.",
      );
    }
    this.db.transaction((tx) => {
      this.record(tx, {
        action: "data.export",
        userId,
        entityType: "audit_log",
        afterJson: JSON.stringify({
          from: input.from,
          to: input.to,
          filePath: input.filePath,
          count: entries.length,
        }),
      });
    });
    return { filePath: input.filePath };
  }

  private async scan(deviceId: string, end: number, stopped: () => boolean) {
    const store = new AuditRepository(this.db, this.ctx);
    let previous = GENESIS;
    let seq = 0;
    while (seq < end && !stopped()) {
      const rows = store.page(deviceId, seq, end);
      if (!rows.length) return seq + 1;
      const checked = verifyPage(rows, seq, previous);
      if (!checked.valid) return checked.seq;
      seq = checked.seq;
      previous = checked.previous;
      await yieldToCounter();
    }
    return null;
  }
}
function verifyPage(rows: import("@shopos/core").AuditRow[], seq: number, previous: string) {
  for (const { prevHash, rowHash, ...payload } of rows) {
    seq++;
    const valid =
      payload.seq === seq &&
      prevHash === previous &&
      hashAuditRow(previous, payload, sha256) === rowHash;
    if (!valid) return { valid, seq, previous };
    previous = rowHash;
  }
  return { valid: true, seq, previous };
}
