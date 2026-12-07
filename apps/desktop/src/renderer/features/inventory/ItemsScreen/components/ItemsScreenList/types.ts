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
    toggleFamily: (familyId: string) => void;
  };
  onEditFamily: (familyId: string) => void;
}
