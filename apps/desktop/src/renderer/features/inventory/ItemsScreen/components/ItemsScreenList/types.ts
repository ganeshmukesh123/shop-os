import type { IItemListRow, IItem } from "@shopos/core";
import type { IItemActionHandlers } from "../ItemActionsMenu";

export interface IItemsScreenListState {
  rows: readonly IItemListRow[];
  /** Changes after each save, so an open grid reads its items again */
  refreshKey: number;
  isEmpty: boolean;
  emptyText: string;
}
export interface IOpenFamilyState {
  openFamilyId: string | null;
  toggleFamily: (familyId: string) => void;
}
export interface IItemsScreenListProps {
  list: IItemsScreenListState;
  handlersFor: (item: IItem) => IItemActionHandlers;
  openFamily: IOpenFamilyState;
  onEditFamily: (familyId: string) => void;
}
