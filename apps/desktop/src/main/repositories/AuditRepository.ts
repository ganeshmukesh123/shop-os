import { and, asc, desc, eq, gt, lte } from "drizzle-orm";
import type { AuditRow } from "@shopos/core";
import type { Handle } from "../db/connection";
import { newId } from "../db/ids";
import { device, auditLog, exceptionEvent, exceptionKind } from "../db/schema";
import type { ICtx } from "../db/seed";

export class AuditRepository {
  constructor(
    private readonly db: Handle,
    private readonly ctx: ICtx,
  ) {}
  head() {
    return this.db
      .select({ seq: auditLog.seq, rowHash: auditLog.rowHash, deviceTime: auditLog.deviceTime })
      .from(auditLog)
      .where(eq(auditLog.deviceId, this.ctx.deviceId))
      .orderBy(desc(auditLog.seq))
      .get();
  }
  private base(now: number) {
    return {
      id: newId(),
      businessId: this.ctx.businessId,
      shopId: this.ctx.shopId,
      createdAt: now,
      updatedAt: now,
    };
  }
  append(row: AuditRow) {
    this.db
      .insert(auditLog)
      .values({ ...this.base(row.deviceTime), ...row })
      .run();
  }
  heads() {
    return this.db
      .select({ deviceId: device.id })
      .from(device)
      .where(eq(device.shopId, this.ctx.shopId))
      .orderBy(asc(device.id))
      .all()
      .map(({ deviceId }) => {
        const last = this.db
          .select({ seq: auditLog.seq })
          .from(auditLog)
          .where(eq(auditLog.deviceId, deviceId))
          .orderBy(desc(auditLog.seq))
          .limit(1)
          .get();
        return { deviceId, end: last?.seq ?? 0 };
      });
  }
  page(deviceId: string, after: number, end: number): AuditRow[] {
    return this.db
      .select({
        seq: auditLog.seq,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        userId: auditLog.userId,
        deviceTime: auditLog.deviceTime,
        serverTime: auditLog.serverTime,
        beforeJson: auditLog.beforeJson,
        afterJson: auditLog.afterJson,
        reason: auditLog.reason,
        prevHash: auditLog.prevHash,
        rowHash: auditLog.rowHash,
        deviceId: auditLog.deviceId,
      })
      .from(auditLog)
      .where(
        and(
          eq(auditLog.shopId, this.ctx.shopId),
          eq(auditLog.deviceId, deviceId),
          gt(auditLog.seq, after),
          lte(auditLog.seq, end),
        ),
      )
      .orderBy(asc(auditLog.seq))
      .limit(256)
      .all();
  }
  alert(kind: "audit_clock" | "audit_chain", deviceId: string, seq: number, now: number) {
    const detail = `${deviceId} at sequence ${seq}`;
    const exists = this.db
      .select({ id: exceptionEvent.id })
      .from(exceptionEvent)
      .where(
        and(
          eq(exceptionEvent.shopId, this.ctx.shopId),
          eq(exceptionEvent.kind, kind),
          eq(exceptionEvent.detail, detail),
          eq(exceptionEvent.status, "open"),
        ),
      )
      .get();
    if (exists) return;
    this.db
      .insert(exceptionKind)
      .values({ ...this.base(now), code: kind })
      .onConflictDoNothing()
      .run();
    this.db
      .insert(exceptionEvent)
      .values({
        ...this.base(now),
        kind,
        subjectType: "device",
        subjectIds: JSON.stringify([deviceId]),
        detail,
      })
      .run();
  }
}
