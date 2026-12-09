import type { ReactNode } from "react";
import type { IItemListItemRow } from "@shopos/core";

export interface IItemListProps {
  rows: readonly IItemListItemRow[];
  /** The actions cell for one row */
  renderActions: (row: IItemListItemRow) => ReactNode;
}
