import type { IItemCounts, IItemListRow } from "@shopos/core";

/** The Items screen's list: the chosen tile's rows, the tile counts and one reload for both. */
export interface IItemsList {
  /** Item rows, and family rows By family */
  rows: IItemListRow[];
  /** Rows in the tile (and search), across every page */
  total: number;
  /** Items those rows hold: a family row counts its items (spec 021) */
  itemTotal: number;
  /** The four tile counts; null until the first answer */
  counts: IItemCounts | null;
  /** Counts reloads, so an open family's grid reads its items again too */
  refreshKey: number;
  /** Loaded, and nothing to show */
  isEmpty: boolean;
  /** What the empty list says: no match for the search, or the tile's own empty text */
  emptyText: string;
  reload: () => void;
}
