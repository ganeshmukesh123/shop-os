import type { ItemListView, ItemTile } from "@shopos/core";

/** What the Items list shows: the chosen tile, the search text and By family or Flat list. */
export interface IItemRowsFilter {
  tile: ItemTile;
  query: string;
  view: ItemListView;
}
