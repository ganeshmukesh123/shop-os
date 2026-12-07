import { assertQuantity } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { BillTintRepository } from "../../repositories/BillTintRepository";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { ItemRepository } from "../../repositories/ItemRepository";
import { StockRepository } from "../../repositories/StockRepository";
import { finalSurvivorOf } from "../barcode";
import type { ITintedLine } from "./tintedLines";

/**
 * Inside the bill transaction: the line's colorant snapshot rows, and one `sale` movement per
 * colorant on its survivor, so the colorant stock that moved in a merge stays exact (SC-004).
 * Returns the colorant variants posted, for the below-zero list.
 */
export function writeTintedLine(
  handle: Handle,
  ctx: ICtx,
  saved: { billId: string; billLineId: string; cansMilli: number },
  tinted: ITintedLine,
): string[] {
  assertQuantity(saved.cansMilli, false);
  const canCount = saved.cansMilli / 1000;
  new BillTintRepository(handle, ctx).insertColorants(saved.billLineId, tinted.colorants);
  const families = new FamilyRepository(handle, ctx);
  const stock = new StockRepository(handle, ctx);
  const items = new ItemRepository(handle, ctx);
  return tinted.colorants.map((colorant) => {
    const postedId = finalSurvivorOf(families, colorant.colorantVariantId);
    const usedMilli = colorant.qtyMilli * canCount;
    stock.append({
      itemId: postedId,
      quantityMilli: -usedMilli,
      reason: "sale",
      billId: saved.billId,
    });
    items.addStockDelta(postedId, -usedMilli);
    return postedId;
  });
}
