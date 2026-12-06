import type { IItemListItemRow } from "@shopos/core";
import type { IItemsScreenDialogs } from "../../hooks/useItemsScreenDialogs";

export interface IListedItemActionsProps {
  row: IItemListItemRow;
  dialogs: IItemsScreenDialogs;
  /** Reload the list and the tile counts after a change */
  onChanged: () => void;
}
