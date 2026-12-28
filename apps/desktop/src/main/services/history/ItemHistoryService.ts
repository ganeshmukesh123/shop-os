import {
  CoreError,
  itemsHistoryInput,
  type IItemHistoryEvent,
  type ItemsHistoryInput,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { HistoryRepository } from "../../repositories/HistoryRepository";
import { finalSurvivorOf } from "../barcode";

/**
 * items.history (spec 002 T095, OD-7): what changed an item's stock, newest first: opening
 * stock, bills and their cancels, adjustments and merges, including the rows of every variant
 * merged into it (following merged_into_id). Read only.
 */
export class ItemHistoryService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  history(raw: ItemsHistoryInput): { events: IItemHistoryEvent[] } {
    const { variantId } = itemsHistoryInput.parse(raw);
    const families = new FamilyRepository(this.db, this.ctx);
    if (!families.getVariant(variantId))
      throw new CoreError("NOT_FOUND", "This item is not here any more");
    const history = new HistoryRepository(this.db, this.ctx);
    const mergedIn = history
      .mergedVariants()
      .filter((variant) => finalSurvivorOf(families, variant.id) === variantId)
      .map(({ id }) => id);
    return { events: history.eventsOf([variantId, ...mergedIn]) };
  }
}
