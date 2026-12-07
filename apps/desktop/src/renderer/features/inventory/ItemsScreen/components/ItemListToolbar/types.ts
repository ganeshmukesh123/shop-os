import type { ItemListView } from "@shopos/core";

export interface IItemListToolbarProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** Rows in the chosen tile that match the search */
  total: number;
  /** Items those rows hold; more than total when a family row holds several */
  itemTotal: number;
  view: ItemListView;
  onViewChange: (view: ItemListView) => void;
  /** ↓ in the search: into the list, at the item the search matched (SC-004) */
  onMoveIntoList: () => void;
}
