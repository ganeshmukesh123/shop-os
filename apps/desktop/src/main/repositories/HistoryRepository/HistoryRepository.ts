import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { IItemHistoryEvent, ItemHistoryKind } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { itemVariant } from "../../db/itemSchema";
import { itemMergeLog } from "../../db/mergeLogSchema";
import { bill } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { stockMovement } from "../../db/stockSchema";

const KIND_BY_MOVEMENT: Record<string, ItemHistoryKind> = {
  opening: "opening",
  sale: "bill",
  sale_cancel: "bill_cancel",
  adjustment: "adjustment",
};

/** A merge's movements say merge or merge_reverse; the others say what moved the stock. */
function kindOf(movementType: string, mergeAction: string | null): ItemHistoryKind {
  if (mergeAction) return mergeAction === "reverse" ? "merge_reverse" : "merge";
  return KIND_BY_MOVEMENT[movementType] ?? "adjustment";
}

/** An item's stock movements as history events (spec 002 T095, OD-7). */
export class HistoryRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  /** Variants that were merged into another one, with what they point at. */
  mergedVariants(): { id: string; mergedIntoId: string }[] {
    return this.databaseHandle
      .select({ id: itemVariant.id, mergedIntoId: itemVariant.mergedIntoId })
      .from(itemVariant)
      .where(and(eq(itemVariant.shopId, this.ctx.shopId), isNotNull(itemVariant.mergedIntoId)))
      .all() as { id: string; mergedIntoId: string }[];
  }

  /** Every movement of these variants, newest first, with its bill number or merge action. */
  eventsOf(variantIds: readonly string[]): IItemHistoryEvent[] {
    const signedQty = sql<number>`case when ${stockMovement.toLocationId} is not null then ${stockMovement.qtyBaseMilli} else -${stockMovement.qtyBaseMilli} end`;
    return this.databaseHandle
      .select({
        at: stockMovement.occurredAt,
        movementType: stockMovement.movementType,
        qtyMilli: signedQty,
        billNo: bill.billNo,
        note: stockMovement.note,
        variantId: stockMovement.variantId,
        mergeAction: itemMergeLog.action,
      })
      .from(stockMovement)
      .leftJoin(bill, and(eq(stockMovement.docType, "bill"), eq(bill.id, stockMovement.docId)))
      .leftJoin(
        itemMergeLog,
        and(eq(stockMovement.docType, "item_merge"), eq(itemMergeLog.id, stockMovement.docId)),
      )
      .where(
        and(
          eq(stockMovement.shopId, this.ctx.shopId),
          inArray(stockMovement.variantId, [...variantIds]),
        ),
      )
      .orderBy(desc(stockMovement.occurredAt), desc(sql`${stockMovement}.rowid`))
      .all()
      .map(({ movementType, mergeAction, ...event }) => ({
        ...event,
        kind: kindOf(movementType, mergeAction),
      }));
  }
}
