import type { IGridTab, IItem } from "@shopos/core";

export interface IGridTabsProps {
  tabs: readonly IGridTab[];
  items: readonly IItem[];
  onPick: (item: IItem) => void;
}
