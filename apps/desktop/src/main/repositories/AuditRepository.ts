import { and, asc, desc, eq, gt, gte, lte, sql } from "drizzle-orm";
import type { AuditRow, IAuditEntry, IAuditListInput } from "@shopos/core";
import type { Handle } from "../db/connection";
import { newId } from "../db/ids";
import { appUser, device, auditLog, exceptionEvent, exceptionKind } from "../db/schema";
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
  totalCount(): number {
    const row = this.db
      .select({ total: sql<number>`count(*)` })
      .from(auditLog)
      .where(eq(auditLog.shopId, this.ctx.shopId))
      .get();
    return Number(row?.total ?? 0);
  }
  list(filter: IAuditListInput): { entries: IAuditEntry[]; total: number } {
    const conditions = [eq(auditLog.shopId, this.ctx.shopId)];
    if (filter.from !== undefined) conditions.push(gte(auditLog.deviceTime, filter.from));
    if (filter.to !== undefined) conditions.push(lte(auditLog.deviceTime, filter.to));
    if (filter.userId) conditions.push(eq(auditLog.userId, filter.userId));
    if (filter.action) conditions.push(eq(auditLog.action, filter.action));
    if (filter.entityType) conditions.push(eq(auditLog.entityType, filter.entityType));
    if (filter.entityId) conditions.push(eq(auditLog.entityId, filter.entityId));
    const whereClause = and(...conditions);
    const totalRow = this.db
      .select({ total: sql<number>`count(*)` })
      .from(auditLog)
      .where(whereClause)
      .get();
    const entries = this.db
      .select({
        seq: auditLog.seq,
        action: auditLog.action,
        entityType: auditLog.entityType,
        entityId: auditLog.entityId,
        userId: auditLog.userId,
        userName: appUser.name,
        deviceId: auditLog.deviceId,
        deviceTime: auditLog.deviceTime,
        beforeJson: auditLog.beforeJson,
        afterJson: auditLog.afterJson,
        reason: auditLog.reason,
      })
      .from(auditLog)
      .leftJoin(appUser, eq(appUser.id, auditLog.userId))
      .where(whereClause)
      .orderBy(desc(auditLog.deviceTime), desc(auditLog.seq))
      .limit(filter.limit)
      .offset(filter.offset)
      .all();
    return { entries, total: Number(totalRow?.total ?? 0) };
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
