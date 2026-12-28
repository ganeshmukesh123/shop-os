import type { Ref } from "react";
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
  focusVariantId: string | null;
  focusSeq: number;
  toggleFamily: (familyId: string) => void;
}
export interface IItemsScreenListProps {
  list: IItemsScreenListState;
  handlersFor: (item: IItem) => IItemActionHandlers;
  openFamily: IOpenFamilyState;
  listRef: Ref<HTMLDivElement>;
  onEditFamily: (familyId: string) => void;
}
