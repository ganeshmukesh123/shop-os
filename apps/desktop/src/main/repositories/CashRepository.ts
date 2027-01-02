import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type {
  CashEntryKind,
  CashSessionStatus,
  ICashEntry,
  ICashSession,
  IOwnerExceptionSummary,
} from "@shopos/core";
import type { Handle } from "../db/connection";
import { newId } from "../db/ids";
import {
  cashCount,
  cashEntry,
  cashSession,
  exceptionEvent,
  exceptionKind,
  shopProfile,
} from "../db/schema";
import type { ICtx } from "../db/seed";

function toSession(row: typeof cashSession.$inferSelect): ICashSession {
  return {
    id: row.id,
    counterCode: row.counterCode,
    businessDate: row.businessDate,
    sessionNo: row.sessionNo,
    status: row.status as CashSessionStatus,
    openingFloatPaise: row.openingFloatPaise,
    openedBy: row.openedBy,
    openedAt: row.openedAt,
    expectedPaise: row.expectedPaise,
    countedPaise: row.countedPaise,
    variancePaise: row.variancePaise,
    varianceReason: row.varianceReason,
    closedBy: row.closedBy,
    closedAt: row.closedAt,
  };
}

function toEntry(row: typeof cashEntry.$inferSelect): ICashEntry {
  return {
    id: row.id,
    sessionId: row.sessionId,
    kind: row.kind as CashEntryKind,
    amountPaise: row.amountPaise,
    docType: row.docType,
    docId: row.docId,
    note: row.note,
    userId: row.userId,
    occurredAt: row.occurredAt,
  };
}

export class CashRepository {
  constructor(
    private readonly db: Handle,
    private readonly ctx: ICtx,
  ) {}

  getCashSettings(): {
    counterCode: string;
    timeZone: string;
    varianceAlertPaise: number;
    denominationsPaise: number[];
  } {
    const row = this.db
      .select({
        counterCode: shopProfile.seriesCode,
        timeZone: shopProfile.timeZone,
        varianceAlertPaise: shopProfile.cashVarianceAlertPaise,
        denominationsJson: shopProfile.denominationsPaise,
      })
      .from(shopProfile)
      .where(eq(shopProfile.shopId, this.ctx.shopId))
      .get();
    if (!row) throw new Error("Shop profile missing.");
    let denominationsPaise = [50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
    try {
      const parsed: unknown = JSON.parse(row.denominationsJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        denominationsPaise = parsed.filter((entry): entry is number => typeof entry === "number");
      }
    } catch {
      // keep default list
    }
    return {
      counterCode: row.counterCode,
      timeZone: row.timeZone,
      varianceAlertPaise: row.varianceAlertPaise,
      denominationsPaise,
    };
  }

  getActiveSession(counterCode: string): ICashSession | undefined {
    const row = this.db
      .select()
      .from(cashSession)
      .where(
        and(
          eq(cashSession.shopId, this.ctx.shopId),
          eq(cashSession.counterCode, counterCode),
          inArray(cashSession.status, ["open", "counting"]),
        ),
      )
      .get();
    return row ? toSession(row) : undefined;
  }

  nextSessionNo(counterCode: string, businessDate: string): number {
    const row = this.db
      .select({ maxNo: sql<number>`coalesce(max(${cashSession.sessionNo}), 0)` })
      .from(cashSession)
      .where(
        and(
          eq(cashSession.shopId, this.ctx.shopId),
          eq(cashSession.counterCode, counterCode),
          eq(cashSession.businessDate, businessDate),
        ),
      )
      .get();
    return Number(row?.maxNo ?? 0) + 1;
  }

  insertSession(input: {
    counterCode: string;
    businessDate: string;
    sessionNo: number;
    openingFloatPaise: number;
    openedBy: string;
    openedAt: number;
  }): ICashSession {
    const row = this.db
      .insert(cashSession)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: input.openedAt,
        updatedAt: input.openedAt,
        counterCode: input.counterCode,
        businessDate: input.businessDate,
        sessionNo: input.sessionNo,
        status: "open",
        openingFloatPaise: input.openingFloatPaise,
        openedBy: input.openedBy,
        openedAt: input.openedAt,
      })
      .returning()
      .get();
    return toSession(row);
  }

  insertEntry(input: {
    sessionId: string;
    kind: CashEntryKind;
    amountPaise: number;
    docType?: string | null;
    docId?: string | null;
    note?: string | null;
    userId: string;
    occurredAt: number;
  }): ICashEntry {
    const row = this.db
      .insert(cashEntry)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: input.occurredAt,
        updatedAt: input.occurredAt,
        sessionId: input.sessionId,
        kind: input.kind,
        amountPaise: input.amountPaise,
        docType: input.docType ?? null,
        docId: input.docId ?? null,
        note: input.note ?? null,
        userId: input.userId,
        occurredAt: input.occurredAt,
      })
      .returning()
      .get();
    return toEntry(row);
  }

  listEntries(sessionId: string): ICashEntry[] {
    return this.db
      .select()
      .from(cashEntry)
      .where(and(eq(cashEntry.shopId, this.ctx.shopId), eq(cashEntry.sessionId, sessionId)))
      .orderBy(asc(cashEntry.occurredAt), asc(cashEntry.id))
      .all()
      .map(toEntry);
  }

  updateStatus(sessionId: string, status: "open" | "counting", nowMs: number): ICashSession {
    const row = this.db
      .update(cashSession)
      .set({ status, updatedAt: nowMs })
      .where(and(eq(cashSession.id, sessionId), eq(cashSession.shopId, this.ctx.shopId)))
      .returning()
      .get();
    return toSession(row);
  }

  insertCount(sessionId: string, denominationsJson: string, totalPaise: number, nowMs: number) {
    return this.db
      .insert(cashCount)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: nowMs,
        updatedAt: nowMs,
        sessionId,
        denominationsJson,
        totalPaise,
      })
      .returning()
      .get();
  }

  closeSession(
    sessionId: string,
    closeData: {
      expectedPaise: number;
      countedPaise: number;
      variancePaise: number;
      varianceReason: string | null;
      closedBy: string;
      closedAt: number;
    },
  ): ICashSession {
    const row = this.db
      .update(cashSession)
      .set({
        status: "closed",
        expectedPaise: closeData.expectedPaise,
        countedPaise: closeData.countedPaise,
        variancePaise: closeData.variancePaise,
        varianceReason: closeData.varianceReason,
        closedBy: closeData.closedBy,
        closedAt: closeData.closedAt,
        updatedAt: closeData.closedAt,
      })
      .where(and(eq(cashSession.id, sessionId), eq(cashSession.shopId, this.ctx.shopId)))
      .returning()
      .get();
    return toSession(row);
  }

  listSessionsForDay(businessDate: string, counterCode: string): ICashSession[] {
    return this.db
      .select()
      .from(cashSession)
      .where(
        and(
          eq(cashSession.shopId, this.ctx.shopId),
          eq(cashSession.counterCode, counterCode),
          eq(cashSession.businessDate, businessDate),
        ),
      )
      .orderBy(desc(cashSession.sessionNo))
      .all()
      .map(toSession);
  }

  getCountForSession(sessionId: string) {
    return this.db
      .select()
      .from(cashCount)
      .where(and(eq(cashCount.shopId, this.ctx.shopId), eq(cashCount.sessionId, sessionId)))
      .get();
  }

  raiseDeviceException(kind: string, detail: string, nowMs: number): void {
    const base = {
      id: newId(),
      businessId: this.ctx.businessId,
      shopId: this.ctx.shopId,
      createdAt: nowMs,
      updatedAt: nowMs,
    };
    this.db
      .insert(exceptionKind)
      .values({ ...base, code: kind })
      .onConflictDoNothing()
      .run();
    this.db
      .insert(exceptionEvent)
      .values({
        ...base,
        id: newId(),
        kind,
        subjectType: "device",
        subjectIds: JSON.stringify([this.ctx.deviceId]),
        detail: detail.slice(0, 200),
      })
      .run();
  }

  listOpenDeviceExceptions(): IOwnerExceptionSummary[] {
    return this.db
      .select({
        id: exceptionEvent.id,
        kind: exceptionEvent.kind,
        detail: exceptionEvent.detail,
        createdAt: exceptionEvent.createdAt,
      })
      .from(exceptionEvent)
      .where(
        and(
          eq(exceptionEvent.shopId, this.ctx.shopId),
          eq(exceptionEvent.subjectType, "device"),
          eq(exceptionEvent.status, "open"),
        ),
      )
      .orderBy(desc(exceptionEvent.createdAt))
      .all();
  }
}
