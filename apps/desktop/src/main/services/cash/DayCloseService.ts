import { and, eq, gte, lte } from "drizzle-orm";
import { buildDayCloseSummary, businessDateOf, type IDayCloseSummaryResult } from "@shopos/core";
import type { DB } from "../../db/connection";
import { approvalRequest, bill, billTender } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { CashRepository } from "../../repositories/CashRepository";

export class DayCloseService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly now: () => number = Date.now,
  ) {}

  summary(input: { businessDate?: string; counterCode?: string } = {}): IDayCloseSummaryResult {
    const cashRepo = new CashRepository(this.db, this.ctx);
    const settings = cashRepo.getCashSettings();
    const businessDate = input.businessDate ?? businessDateOf(this.now(), settings.timeZone);
    const counterCode = input.counterCode ?? settings.counterCode;

    const billRows = this.db
      .select({
        id: bill.id,
        totalPaise: bill.totalPaise,
        status: bill.status,
        mode: billTender.mode,
      })
      .from(bill)
      .innerJoin(billTender, eq(billTender.billId, bill.id))
      .where(
        and(
          eq(bill.shopId, this.ctx.shopId),
          eq(bill.businessDate, businessDate),
          eq(bill.counterCode, counterCode),
        ),
      )
      .all();

    const salesByMode: Record<string, Array<{ id: string; amountPaise: number }>> = {
      cash: [],
      upi: [],
      card: [],
      unpaid: [],
    };
    const cancels: Array<{ id: string; amountPaise: number }> = [];

    for (const row of billRows) {
      if (row.status === "cancelled") {
        cancels.push({ id: row.id, amountPaise: row.totalPaise });
      } else {
        salesByMode[row.mode] ??= [];
        salesByMode[row.mode]!.push({ id: row.id, amountPaise: row.totalPaise });
      }
    }

    const dayStartMs = new Date(`${businessDate}T00:00:00Z`).getTime() - 12 * 3600 * 1000;
    const dayEndMs = dayStartMs + 48 * 3600 * 1000;
    const approvals = this.db
      .select({ id: approvalRequest.id, requestedAt: approvalRequest.requestedAt })
      .from(approvalRequest)
      .where(
        and(
          eq(approvalRequest.shopId, this.ctx.shopId),
          gte(approvalRequest.requestedAt, dayStartMs),
          lte(approvalRequest.requestedAt, dayEndMs),
        ),
      )
      .all()
      .filter((row) => businessDateOf(row.requestedAt, settings.timeZone) === businessDate)
      .map((row) => row.id);

    const sessions = cashRepo.listSessionsForDay(businessDate, counterCode);
    const closedSession = sessions.find((entry) => entry.status === "closed");
    const closedCount = closedSession ? cashRepo.getCountForSession(closedSession.id) : undefined;
    const cashInput =
      closedSession && closedCount && closedSession.countedPaise !== null
        ? {
            entries: cashRepo
              .listEntries(closedSession.id)
              .map((entry) => ({ id: entry.id, amountPaise: entry.amountPaise })),
            countedPaise: closedSession.countedPaise,
            countId: closedCount.id,
          }
        : undefined;

    const coreSummary = buildDayCloseSummary({
      salesByMode,
      cancels,
      approvals,
      cash: cashInput,
    });

    const documentIds = Array.from(
      new Set([
        ...Object.values(coreSummary.salesByMode).flatMap((bucket) => bucket?.documentIds ?? []),
        ...(coreSummary.cancels?.documentIds ?? []),
        ...coreSummary.approvals.documentIds,
        ...(coreSummary.cash?.documentIds ?? []),
      ]),
    );

    return {
      businessDate,
      counterCode,
      ...coreSummary,
      documentIds,
      openExceptions: cashRepo.listOpenDeviceExceptions(),
    };
  }
}
