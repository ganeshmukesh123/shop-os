import type { Ref } from "react";
import type { IItemListRow, IItem } from "@shopos/core";
import type { IItemActionHandlers } from "../ItemActionsMenu";

export interface IItemsScreenListProps {
  list: {
    rows: readonly IItemListRow[];
    /** Changes after each save, so an open grid reads its items again */
    refreshKey: number;
    isEmpty: boolean;
    emptyText: string;
  };
  handlersFor: (item: IItem) => IItemActionHandlers;
  openFamily: {
    openFamilyId: string | null;
    focusVariantId: string | null;
    toggleFamily: (familyId: string) => void;
  };
  listRef: Ref<HTMLTableElement>;
  onEditFamily: (familyId: string) => void;
}
