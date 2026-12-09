import {
  itemsCountsInput,
  itemsListRowsInput,
  type IItemCounts,
  type IItemListPage,
  type ItemsCountsInput,
  type ItemsListRowsInput,
  type ItemTile,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { ItemListRepository } from "../../repositories/ItemListRepository";
import type { SearchService } from "../search";

/** items.counts and items.listRows: the Items screen's tiles and list (spec 021, research D1, D2). */
export class ItemListService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly search: Pick<SearchService, "searchVariants">,
  ) {}

  counts(raw: ItemsCountsInput): IItemCounts {
    itemsCountsInput.parse(raw);
    return new ItemListRepository(this.db, this.ctx).countTiles();
  }

  /** One page of the chosen tile: by name, or with a search, the matches best first. */
  listRows(raw: ItemsListRowsInput): IItemListPage {
    const { tile, query, limit, offset } = itemsListRowsInput.parse(raw);
    const repository = new ItemListRepository(this.db, this.ctx);
    if (!query) {
      return repository.listItemRows({ tile, limit, offset });
    }
    const matchingIds = this.matchingIdsInTile(repository, query, tile);
    const pageIds = matchingIds.slice(offset, offset + limit);
    return { rows: repository.listItemRowsByIds(pageIds, tile), total: matchingIds.length };
  }

  /**
   * The search index's matches in the tile, in its rank, then items whose name, code or search
   * name contains the text (research D2, O3). Only ids are held, and only a page of rows is read,
   * so a broad search never binds one SQL value per match. The index holds active items only, so
   * the Inactive tile is all text matches.
   */
  private matchingIdsInTile(repository: ItemListRepository, query: string, tile: ItemTile) {
    const idsInTile = new Set(repository.listTileIds(tile));
    const rankedIds = this.search
      .searchVariants(query)
      .map((result) => result.id)
      .filter((variantId) => idsInTile.has(variantId));
    return [...new Set([...rankedIds, ...repository.findIdsContaining(query, tile)])];
  }
}
