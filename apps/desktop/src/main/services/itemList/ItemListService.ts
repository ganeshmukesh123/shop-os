import {
  countItemsInRows,
  itemsCountsInput,
  itemsListRowsInput,
  type IItemCounts,
  type IItemListItemRow,
  type IItemListPage,
  type IItemListRow,
  type ISearchResult,
  type ItemsCountsInput,
  type ItemsListRowsInput,
  type ItemTile,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { FamilyRowRepository } from "../../repositories/FamilyRowRepository";
import { ItemListRepository, type ITilePage } from "../../repositories/ItemListRepository";
import { foldFamilyMatches } from "./foldFamilyMatches";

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
   * One page of the chosen tile. By family, a family of 2 or more items is one row. With a search,
   * rows follow the search index's rank.
   */
  listRows(raw: ItemsListRowsInput): IItemListPage {
    const { tile, view, query, limit, offset } = itemsListRowsInput.parse(raw);
    const page: ITilePage = { tile, query: query || undefined, limit, offset };
    // "Families" lists the families themselves, so it is folded in either view (T034)
    const isFolded = view === "byFamily" || tile === "families";
    const hasQuery = page.query !== undefined;
    if (hasQuery) {
      const matches = this.matchesFor(page.query ?? "", tile);
      const rows = isFolded ? this.folded(matches, tile) : matches;
      const itemTotal = countItemsInRows(rows);
      return { rows: rows.slice(offset, offset + limit), total: rows.length, itemTotal };
    }
    const items = new ItemListRepository(this.db, this.ctx);
    if (isFolded) {
      const familyPage = new FamilyRowRepository(this.db, this.ctx).listFamilyRows(page);
      return { ...familyPage, itemTotal: items.countTile(tile) };
    }
    const itemPage = items.listItemRows(page);
    return { ...itemPage, itemTotal: itemPage.total };
  }

  /**
   * Every item of the tile that matches, best first. The index holds active items only, so
   * "Inactive" matches names (research O3).
   */
  private matchesFor(query: string, tile: ItemTile): IItemListItemRow[] {
    const repository = new ItemListRepository(this.db, this.ctx);
    const usesSearchIndex = tile !== "inactive" && this.search !== undefined;
    if (usesSearchIndex) {
      const results = this.search?.searchVariants(query) ?? [];
      return repository.listItemRowsByIds(
        results.map((result) => result.id),
        tile,
      );
    }
    return repository.itemRowsMatchingName(query, tile);
  }

  private folded(matches: readonly IItemListItemRow[], tile: ItemTile): IItemListRow[] {
    const familyIds = [...new Set(matches.map((match) => match.familyId))];
    const familyRows = new FamilyRowRepository(this.db, this.ctx).familyRowsFor(familyIds, tile);
    return foldFamilyMatches(matches, familyRows);
  }
}
