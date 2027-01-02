import { and, count, desc, eq } from "drizzle-orm";
import type { IHeldBill } from "@shopos/core";
import type { Handle } from "../db/connection";
import { heldBill } from "../db/billingSchema";
import { newId, nowMs } from "../db/ids";
import type { ICtx } from "../db/seed";

function toHeldBill(row: typeof heldBill.$inferSelect): IHeldBill {
  return {
    id: row.id,
    counterCode: row.counterCode,
    label: row.label,
    payload: JSON.parse(row.payload) as unknown,
    heldAt: row.heldAt,
  };
}

export class HeldBillRepository {
  constructor(
    private readonly handle: Handle,
    private readonly ctx: ICtx,
  ) {}

  countByCounter(counterCode: string): number {
    const row = this.handle
      .select({ total: count() })
      .from(heldBill)
      .where(and(eq(heldBill.shopId, this.ctx.shopId), eq(heldBill.counterCode, counterCode)))
      .get();
    return row?.total ?? 0;
  }

  listByCounter(counterCode: string): IHeldBill[] {
    const rows = this.handle
      .select()
      .from(heldBill)
      .where(and(eq(heldBill.shopId, this.ctx.shopId), eq(heldBill.counterCode, counterCode)))
      .orderBy(desc(heldBill.heldAt), desc(heldBill.id))
      .all();
    return rows.map(toHeldBill);
  }

  insert(params: {
    counterCode: string;
    label: string | null;
    payload: unknown;
    heldAt: number;
  }): IHeldBill {
    const now = nowMs();
    const row = this.handle
      .insert(heldBill)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: now,
        updatedAt: now,
        counterCode: params.counterCode,
        label: params.label,
        payload: JSON.stringify(params.payload),
        heldAt: params.heldAt,
      })
      .returning()
      .get();
    return toHeldBill(row);
  }

  popById(id: string, counterCode: string): IHeldBill | null {
    const existing = this.handle
      .select()
      .from(heldBill)
      .where(
        and(
          eq(heldBill.id, id),
          eq(heldBill.shopId, this.ctx.shopId),
          eq(heldBill.counterCode, counterCode),
        ),
      )
      .get();
    if (!existing) return null;
    this.handle
      .delete(heldBill)
      .where(and(eq(heldBill.id, id), eq(heldBill.shopId, this.ctx.shopId)))
      .run();
    return toHeldBill(existing);
  }
}
