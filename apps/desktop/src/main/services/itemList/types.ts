import type { ItemTile } from "@shopos/core";

/** A search on the Items list: what was typed, where, how it is shown and which page. */
export interface ISearchedPage {
  query: string;
  tile: ItemTile;
  isFolded: boolean;
  limit: number;
  offset: number;
}

/**
 * One listed search result: an item (`itemCount` 1), or a family row at its first matching item
 * `id`, holding `itemCount` of the tile's items.
 */
export interface IListedMatch {
  id: string;
  familyId: string;
  isFamilyRow: boolean;
  itemCount: number;
}
