import { and, desc, eq, gte, lte } from "drizzle-orm";
import type {
  ApprovalKind,
  ApprovalStatus,
  IApprovalListInput,
  IApprovalRecord,
} from "@shopos/core";
import type { Handle } from "../db/connection";
import { newId, nowMs } from "../db/ids";
import { approvalRequest } from "../db/schema";
import type { ICtx } from "../db/seed";

function toApprovalRecord(row: typeof approvalRequest.$inferSelect): IApprovalRecord {
  return {
    id: row.id,
    kind: row.kind as ApprovalKind,
    subjectType: row.subjectType,
    subjectId: row.subjectId,
    subjectFingerprint: row.subjectFingerprint,
    amountPaise: row.amountPaise,
    detail: JSON.parse(row.detailJson) as Record<string, unknown>,
    requestedBy: row.requestedBy,
    deviceId: row.deviceId,
    requestedAt: row.requestedAt,
    expiresAt: row.expiresAt,
    status: row.status as ApprovalStatus,
    decidedBy: row.decidedBy,
    decidedAt: row.decidedAt,
    decisionMode: row.decisionMode as "pin" | "remote" | null,
    reason: row.reason,
    consumedByType: row.consumedByType,
    consumedById: row.consumedById,
    consumedAt: row.consumedAt,
  };
}

export interface IInsertApprovalRow {
  kind: ApprovalKind;
  subjectType: string;
  subjectId: string;
  subjectFingerprint: string;
  amountPaise: number | null;
  detailJson: string;
  requestedBy: string;
  requestedAt: number;
  expiresAt: number;
}

export class ApprovalRepository {
  constructor(
    private readonly db: Handle,
    private readonly ctx: ICtx,
  ) {}

  insert(input: IInsertApprovalRow): IApprovalRecord {
    const id = newId();
    const row = this.db
      .insert(approvalRequest)
      .values({
        id,
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        deviceId: this.ctx.deviceId,
        createdAt: input.requestedAt,
        updatedAt: input.requestedAt,
        kind: input.kind,
        subjectType: input.subjectType,
        subjectId: input.subjectId,
        subjectFingerprint: input.subjectFingerprint,
        amountPaise: input.amountPaise,
        detailJson: input.detailJson,
        requestedBy: input.requestedBy,
        requestedAt: input.requestedAt,
        expiresAt: input.expiresAt,
        status: "requested",
      })
      .returning()
      .get();
    return toApprovalRecord(row);
  }

  get(approvalId: string): IApprovalRecord | undefined {
    const row = this.db
      .select()
      .from(approvalRequest)
      .where(and(eq(approvalRequest.id, approvalId), eq(approvalRequest.shopId, this.ctx.shopId)))
      .get();
    return row ? toApprovalRecord(row) : undefined;
  }

  list(filter: IApprovalListInput = {}): IApprovalRecord[] {
    const conditions = [eq(approvalRequest.shopId, this.ctx.shopId)];
    if (filter.from !== undefined) conditions.push(gte(approvalRequest.requestedAt, filter.from));
    if (filter.to !== undefined) conditions.push(lte(approvalRequest.requestedAt, filter.to));
    if (filter.status !== undefined) conditions.push(eq(approvalRequest.status, filter.status));
    if (filter.kind !== undefined) conditions.push(eq(approvalRequest.kind, filter.kind));
    return this.db
      .select()
      .from(approvalRequest)
      .where(and(...conditions))
      .orderBy(desc(approvalRequest.requestedAt))
      .all()
      .map(toApprovalRecord);
  }

  markExpired(approvalId: string, updatedAt = nowMs()): void {
    this.db
      .update(approvalRequest)
      .set({ status: "expired", updatedAt })
      .where(and(eq(approvalRequest.id, approvalId), eq(approvalRequest.shopId, this.ctx.shopId)))
      .run();
  }

  decide(
    approvalId: string,
    decision: {
      status: "approved" | "rejected";
      decidedBy: string;
      decidedAt: number;
      decisionMode: "pin" | "remote";
      reason: string | null;
    },
  ): IApprovalRecord {
    const row = this.db
      .update(approvalRequest)
      .set({
        status: decision.status,
        decidedBy: decision.decidedBy,
        decidedAt: decision.decidedAt,
        decisionMode: decision.decisionMode,
        reason: decision.reason,
        updatedAt: decision.decidedAt,
      })
      .where(and(eq(approvalRequest.id, approvalId), eq(approvalRequest.shopId, this.ctx.shopId)))
      .returning()
      .get();
    return toApprovalRecord(row);
  }

  consume(
    approvalId: string,
    consumption: { consumedByType: string; consumedById: string; consumedAt: number },
  ): IApprovalRecord {
    const row = this.db
      .update(approvalRequest)
      .set({
        status: "consumed",
        consumedByType: consumption.consumedByType,
        consumedById: consumption.consumedById,
        consumedAt: consumption.consumedAt,
        updatedAt: consumption.consumedAt,
      })
      .where(and(eq(approvalRequest.id, approvalId), eq(approvalRequest.shopId, this.ctx.shopId)))
      .returning()
      .get();
    return toApprovalRecord(row);
  }
}
