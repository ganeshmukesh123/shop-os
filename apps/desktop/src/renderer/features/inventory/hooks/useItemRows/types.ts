import type { ItemTile } from "@shopos/core";

/** What the Items list shows: the chosen tile and the search text. */
export interface IItemRowsFilter {
  tile: ItemTile;
  query: string;
}
