import type { IItemRowDialog } from "../../../ItemRowDialog";

export interface IListedRowDialogProps {
  /** The open row dialog; passed apart from the screen's dialog state so it is never null here */
  rowDialog: IItemRowDialog;
  /** Closes the row dialog; with `onlyIf`, only when that dialog is still the open one */
  onClose: (onlyIf?: IItemRowDialog) => void;
  /** Reload the list and the tile counts after a change */
  onChanged: () => void;
}
