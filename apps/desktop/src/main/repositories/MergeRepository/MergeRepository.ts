import { and, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import type { IMergeLog, IMergeMove } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { newId, nowMs } from "../../db/ids";
import { itemVariant } from "../../db/itemSchema";
import { itemMergeLog } from "../../db/mergeLogSchema";
import type { ICtx } from "../../db/seed";
import { stockMovement } from "../../db/stockSchema";
import { itemBatch } from "../../db/variantDetailSchema";
import { toMergeLog } from "./mergeLogRows";
import { netBalances } from "./netBalances";

/** The movement column read as a location: to (stock in) or from (stock out). */
type LocationColumn = typeof stockMovement.toLocationId | typeof stockMovement.fromLocationId;

export type INewMergeLog = Omit<IMergeLog, "id" | "createdAt">;

/** Stock moves, batch ownership and the log of item merges (spec 002 research D6). */
export class MergeRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  /** The variant's non-zero balance in each location and batch, signed (negative stock stays negative). */
  balancesOf(variantId: string): IMergeMove[] {
    const ofVariant = and(
      eq(stockMovement.variantId, variantId),
      eq(stockMovement.shopId, this.ctx.shopId),
    );
    return netBalances(
      this.totalsAt(stockMovement.toLocationId, ofVariant),
      this.totalsAt(stockMovement.fromLocationId, ofVariant),
    );
  }

  /** Quantity per location and batch on one side of the movements (to = in, from = out). */
  private totalsAt(locationColumn: LocationColumn, ofVariant: SQL | undefined) {
    return this.databaseHandle
      .select({
        locationId: sql<string>`${locationColumn}`,
        batchId: stockMovement.batchId,
        qtyMilli: sql<number>`sum(${stockMovement.qtyBaseMilli})`,
      })
      .from(stockMovement)
      .where(and(ofVariant, isNotNull(locationColumn)))
      .groupBy(locationColumn, stockMovement.batchId)
      .all();
  }

  /**
   * Move `move.qtyMilli` (positive) at one location and batch from one variant to another: one
   * merge_out from `fromVariantId`, one merge_in to `toVariantId`, both carrying the merge log.
   */
  moveStock(
    fromVariantId: string,
    toVariantId: string,
    move: IMergeMove,
    mergeLogId: string,
  ): void {
    const now = nowMs();
    const common = {
      businessId: this.ctx.businessId,
      shopId: this.ctx.shopId,
      createdAt: now,
      updatedAt: now,
      qtyBaseMilli: move.qtyMilli,
      batchId: move.batchId,
      docType: "item_merge",
      docId: mergeLogId,
      occurredAt: now,
      deviceId: this.ctx.deviceId,
    };
    this.databaseHandle
      .insert(stockMovement)
      .values([
        {
          id: newId(),
          ...common,
          variantId: fromVariantId,
          movementType: "merge_out",
          fromLocationId: move.locationId,
        },
        {
          id: newId(),
          ...common,
          variantId: toVariantId,
          movementType: "merge_in",
          toLocationId: move.locationId,
        },
      ])
      .run();
  }

  batchIdsOf(variantId: string): string[] {
    return this.databaseHandle
      .select({ id: itemBatch.id })
      .from(itemBatch)
      .where(and(eq(itemBatch.variantId, variantId), eq(itemBatch.shopId, this.ctx.shopId)))
      .all()
      .map(({ id }) => id);
  }

  /** Give batches to another variant, keeping their ids, receipt times and MRP. */
  reassignBatches(batchIds: readonly string[], toVariantId: string): void {
    if (batchIds.length === 0) return;
    this.databaseHandle
      .update(itemBatch)
      .set({ variantId: toVariantId, updatedAt: nowMs() })
      .where(inArray(itemBatch.id, [...batchIds]))
      .run();
  }

  /**
   * B points at its survivor and is no longer sold, or (survivor null, a reversal) points at nothing
   * and is active again only if it was active before the merge.
   */
  setMergedInto(variantId: string, survivorId: string | null, isActive: boolean): void {
    this.databaseHandle
      .update(itemVariant)
      .set({ mergedIntoId: survivorId, isActive: isActive ? 1 : 0, updatedAt: nowMs() })
      .where(and(eq(itemVariant.id, variantId), eq(itemVariant.shopId, this.ctx.shopId)))
      .run();
  }

  /** A merge log row and the code rows it moved, or null. */
  getLog(mergeLogId: string): { mergeLog: IMergeLog; movedRows: unknown[] } | null {
    const logRow = this.databaseHandle
      .select()
      .from(itemMergeLog)
      .where(and(eq(itemMergeLog.id, mergeLogId), eq(itemMergeLog.shopId, this.ctx.shopId)))
      .get();
    return logRow
      ? { mergeLog: toMergeLog(logRow), movedRows: JSON.parse(logRow.movedRowsJson) as unknown[] }
      : null;
  }

  /** Whether a reverse row already points at this merge. */
  isReversed(mergeLogId: string): boolean {
    return (
      this.databaseHandle
        .select({ id: itemMergeLog.id })
        .from(itemMergeLog)
        .where(eq(itemMergeLog.mergeLogId, mergeLogId))
        .get() !== undefined
    );
  }

  insertLog(newLog: INewMergeLog, movedRows: readonly unknown[] = []): IMergeLog {
    const now = nowMs();
    const logRow = this.databaseHandle
      .insert(itemMergeLog)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: now,
        updatedAt: now,
        action: newLog.action,
        survivorId: newLog.survivorId,
        mergedId: newLog.mergedId,
        mergeLogId: newLog.mergeLogId,
        movedJson: JSON.stringify(newLog.moved),
        movedBatchIds: JSON.stringify(newLog.movedBatchIds),
        movedBarcodeIds: JSON.stringify(newLog.movedBarcodeIds),
        movedSearchNameIds: JSON.stringify(newLog.movedSearchNameIds),
        movedRowsJson: JSON.stringify(movedRows),
        reason: newLog.reason,
        userLabel: newLog.userLabel,
        reversibleUntil: newLog.reversibleUntil,
        mergedWasActive: newLog.mergedWasActive ? 1 : 0,
      })
      .returning()
      .get();
    return toMergeLog(logRow);
  }
}
