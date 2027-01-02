import { and, desc, eq } from "drizzle-orm";
import type { IProblemReport, ProblemReportStatus } from "@shopos/core";
import type { DB } from "../db/connection";
import type { ICtx } from "../db/seed";
import { appUser, problemReport } from "../db/schema";

export interface IInsertReportInput {
  id: string;
  screen: string;
  userId: string;
  text: string;
  photoPath: string | null;
  voicePath: string | null;
  status: ProblemReportStatus;
  nowMs: number;
}

export class ReportRepository {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  insert(tx: DB, input: IInsertReportInput): void {
    tx.insert(problemReport)
      .values({
        id: input.id,
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        screen: input.screen,
        userId: input.userId,
        text: input.text,
        photoPath: input.photoPath,
        voicePath: input.voicePath,
        status: input.status,
        createdAt: input.nowMs,
        updatedAt: input.nowMs,
      })
      .run();
  }

  getById(id: string, tx: DB = this.db): IProblemReport | null {
    const row = tx
      .select({
        id: problemReport.id,
        screen: problemReport.screen,
        userId: problemReport.userId,
        userName: appUser.name,
        text: problemReport.text,
        photoPath: problemReport.photoPath,
        voicePath: problemReport.voicePath,
        status: problemReport.status,
        createdAt: problemReport.createdAt,
        updatedAt: problemReport.updatedAt,
      })
      .from(problemReport)
      .innerJoin(appUser, eq(problemReport.userId, appUser.id))
      .where(and(eq(problemReport.businessId, this.ctx.businessId), eq(problemReport.id, id)))
      .get();
    if (!row) return null;
    return { ...row, status: row.status as ProblemReportStatus };
  }

  list(status?: ProblemReportStatus): IProblemReport[] {
    const whereClause = status
      ? and(eq(problemReport.businessId, this.ctx.businessId), eq(problemReport.status, status))
      : eq(problemReport.businessId, this.ctx.businessId);

    const rows = this.db
      .select({
        id: problemReport.id,
        screen: problemReport.screen,
        userId: problemReport.userId,
        userName: appUser.name,
        text: problemReport.text,
        photoPath: problemReport.photoPath,
        voicePath: problemReport.voicePath,
        status: problemReport.status,
        createdAt: problemReport.createdAt,
        updatedAt: problemReport.updatedAt,
      })
      .from(problemReport)
      .innerJoin(appUser, eq(problemReport.userId, appUser.id))
      .where(whereClause)
      .orderBy(desc(problemReport.createdAt))
      .all();

    return rows.map((row) => ({ ...row, status: row.status as ProblemReportStatus }));
  }

  updateStatus(tx: DB, id: string, status: ProblemReportStatus, nowMs: number): void {
    tx.update(problemReport)
      .set({ status, updatedAt: nowMs })
      .where(and(eq(problemReport.businessId, this.ctx.businessId), eq(problemReport.id, id)))
      .run();
  }
}
