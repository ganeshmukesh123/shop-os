import type { IGridTab, IItem } from "@shopos/core";

export interface IGridTableProps {
  tab: IGridTab;
  items: readonly IItem[];
  onPick: (item: IItem) => void;
}
