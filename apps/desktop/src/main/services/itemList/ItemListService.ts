import {
  itemsCountsInput,
  itemsListRowsInput,
  type IItemCounts,
  type IItemListPage,
  type IItemListRow,
  type ItemsCountsInput,
  type ItemsListRowsInput,
  type ItemTile,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { FamilyRowRepository } from "../../repositories/FamilyRowRepository";
import { ItemListRepository } from "../../repositories/ItemListRepository";
import type { SearchService } from "../search";
import { countItemsByFamily, foldFamilyMatches, type IItemMatch } from "./foldFamilyMatches";
import type { IListedMatch, ISearchedPage } from "./types";

const asItemEntry = (match: IItemMatch): IListedMatch => ({
  ...match,
  isFamilyRow: false,
  itemCount: 1,
});
const isFamilyEntry = (listed: IListedMatch) => listed.isFamilyRow;
const isItemEntry = (listed: IListedMatch) => listed.isFamilyRow === false;
/** Items the listed rows hold: one for an item, its item count for a family row. */
const countItemsListed = (listed: readonly IListedMatch[]): number =>
  listed.reduce((itemCount, match) => itemCount + match.itemCount, 0);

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

  /**
   * One page of the chosen tile. By family, a family of 2 or more items is one row. With a search,
   * the matches best first.
   */
  listRows(raw: ItemsListRowsInput): IItemListPage {
    const { tile, view, query, limit, offset } = itemsListRowsInput.parse(raw);
    // "Families" lists the families themselves, so it is folded in either view (T034)
    const isFolded = view === "byFamily" || tile === "families";
    if (query) {
      return this.searchedPage({ query, tile, isFolded, limit, offset });
    }
    const page = { tile, limit, offset };
    const items = new ItemListRepository(this.db, this.ctx);
    if (isFolded) {
      const familyPage = new FamilyRowRepository(this.db, this.ctx).listFamilyRows(page);
      return { ...familyPage, itemTotal: items.countTile(tile) };
    }
    const itemPage = items.listItemRows(page);
    return { ...itemPage, itemTotal: itemPage.total };
  }

  /** The matches (folded by family when asked) as ids, then rows read for one page only. */
  private searchedPage({ query, tile, isFolded, limit, offset }: ISearchedPage): IItemListPage {
    const repository = new ItemListRepository(this.db, this.ctx);
    const familyIdByItem = repository.familyIdByItemInTile(tile);
    const matches = this.matchesInTile(repository, familyIdByItem, { query, tile });
    const listed = isFolded
      ? foldFamilyMatches(matches, countItemsByFamily(familyIdByItem))
      : matches.map(asItemEntry);
    const rows = this.rowsFor(listed.slice(offset, offset + limit), tile);
    return { rows, total: listed.length, itemTotal: countItemsListed(listed) };
  }

  /**
   * The search index's matches in the tile, in its rank, then items whose name, code or search
   * name contains the text (research D2, O3). Only ids are held, so a broad search never binds
   * one SQL value per match. The index holds active items only, so Inactive is all text matches.
   */
  private matchesInTile(
    repository: ItemListRepository,
    familyIdByItem: ReadonlyMap<string, string>,
    { query, tile }: Pick<ISearchedPage, "query" | "tile">,
  ): IItemMatch[] {
    const rankedIds = this.search.searchVariants(query).map((result) => result.id);
    const matchingIds = new Set([...rankedIds, ...repository.findIdsContaining(query, tile)]);
    return [...matchingIds].flatMap((id): IItemMatch[] => {
      const familyId = familyIdByItem.get(id);
      return familyId === undefined ? [] : [{ id, familyId }];
    });
  }

  /** The page's rows: its items' rows, and full family rows for its families only. */
  private rowsFor(pageMatches: readonly IListedMatch[], tile: ItemTile): IItemListRow[] {
    const itemIds = pageMatches.filter(isItemEntry).map((match) => match.id);
    const itemRows = new Map(
      new ItemListRepository(this.db, this.ctx)
        .listItemRowsByIds(itemIds, tile)
        .map((itemRow) => [itemRow.id, itemRow]),
    );
    const familyIds = pageMatches.filter(isFamilyEntry).map((match) => match.familyId);
    const familyRows = new FamilyRowRepository(this.db, this.ctx).familyRowsFor(familyIds, tile);
    return pageMatches.flatMap((match): IItemListRow[] => {
      const familyRow = familyRows.get(match.familyId);
      const listedRow = match.isFamilyRow
        ? familyRow && { ...familyRow, matchedVariantId: match.id }
        : itemRows.get(match.id);
      return listedRow ? [listedRow] : [];
    });
  }
}
