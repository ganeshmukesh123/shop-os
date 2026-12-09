import type { ItemTile } from "@shopos/core";

/** A search on the Items list: what was typed, where, how it is shown and which page. */
export interface ISearchedPage {
  query: string;
  tile: ItemTile;
  isFolded: boolean;
  limit: number;
  offset: number;
}
