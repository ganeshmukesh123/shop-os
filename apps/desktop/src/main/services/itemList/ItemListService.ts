import {
  itemsCountsInput,
  itemsListRowsInput,
  type IItemCounts,
  type IItemListPage,
  type ItemsCountsInput,
  type ItemsListRowsInput,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { ItemListRepository } from "../../repositories/ItemListRepository";

/** items.counts and items.listRows: the Items screen's tiles and list (spec 021, research D1). */
export class ItemListService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  counts(raw: ItemsCountsInput): IItemCounts {
    itemsCountsInput.parse(raw);
    return new ItemListRepository(this.db, this.ctx).countTiles();
  }

  /** One page of the chosen tile, by name; rows are items until families fold (spec 021 PR 3). */
  listRows(raw: ItemsListRowsInput): IItemListPage {
    const { tile, query, limit, offset } = itemsListRowsInput.parse(raw);
    const page = { tile, query: query || undefined, limit, offset };
    return new ItemListRepository(this.db, this.ctx).listItemRows(page);
  }
}
