import type { ReactNode, Ref } from "react";
import type { IItemListFamilyRow, IItemListItemRow, IItemListRow } from "@shopos/core";

export interface IItemListProps {
  rows: readonly IItemListRow[];
  /** The actions cell for one item row */
  renderActions: (row: IItemListItemRow) => ReactNode;
  openFamilyId: string | null;
  onToggleFamily: (familyId: string) => void;
  onEditFamily: (familyId: string) => void;
  /** The grid under an open family row */
  renderGrid: (row: IItemListFamilyRow) => ReactNode;
  listRef?: Ref<HTMLTableElement>;
}
