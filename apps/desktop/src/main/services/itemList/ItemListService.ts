import {
  itemsCountsInput,
  itemsListRowsInput,
  type IItemCounts,
  type IItemListPage,
  type ISearchResult,
  type ItemsCountsInput,
  type ItemsListRowsInput,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { ItemListRepository, type ITilePage } from "../../repositories/ItemListRepository";

/** The part of the search service this one uses: each matching variant, best first. */
export interface IItemListSearch {
  searchVariants(query: string): ISearchResult[];
}

/** items.counts and items.listRows: the Items screen's tiles and list (spec 021, research D1, D2). */
export class ItemListService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
    private readonly search?: IItemListSearch,
  ) {}

  counts(raw: ItemsCountsInput): IItemCounts {
    itemsCountsInput.parse(raw);
    return new ItemListRepository(this.db, this.ctx).countTiles();
  }

  /**
   * One page of the chosen tile, by name; with a search, in the search index's rank. The index
   * holds active items only, so "Inactive" searches by name (research O3).
   */
  listRows(raw: ItemsListRowsInput): IItemListPage {
    const { tile, query, limit, offset } = itemsListRowsInput.parse(raw);
    const page: ITilePage = { tile, query: query || undefined, limit, offset };
    const usesSearchIndex = Boolean(page.query) && tile !== "inactive" && Boolean(this.search);
    const repository = new ItemListRepository(this.db, this.ctx);
    return usesSearchIndex ? this.searchedPage(repository, page) : repository.listItemRows(page);
  }

  private searchedPage(repository: ItemListRepository, page: ITilePage): IItemListPage {
    const results = this.search?.searchVariants(page.query ?? "") ?? [];
    const variantIds = results.map((result) => result.id);
    const rows = repository.listItemRowsByIds(variantIds, page.tile);
    return { rows: rows.slice(page.offset, page.offset + page.limit), total: rows.length };
  }
}
