import type { IItemCounts, IItemListItemRow } from "@shopos/core";

/** The Items screen's list: the chosen tile's rows, the tile counts and one reload for both. */
export interface IItemsList {
  rows: IItemListItemRow[];
  /** Rows in the tile (and search), across every page */
  total: number;
  /** The four tile counts; null until the first answer */
  counts: IItemCounts | null;
  /** Loaded, and nothing to show */
  isEmpty: boolean;
  /** What the empty list says: no match for the search, or the tile's own empty text */
  emptyText: string;
  reload: () => void;
}
