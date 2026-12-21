import type { ItemListView } from "@shopos/core";

export interface IItemViewSwitchProps {
  view: ItemListView;
  onViewChange: (view: ItemListView) => void;
}
