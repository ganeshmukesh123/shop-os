import type { IItemsScreenDialogs } from "../../hooks/useItemsScreenDialogs";

export interface IItemsScreenDialogsProps {
  dialogs: IItemsScreenDialogs;
  /** Reload the list and the tile counts after a change */
  onChanged: () => void;
}
