import type { IItem } from "@shopos/core";
import type { IItemRowDialog } from "../../components/ItemRowDialog";

/** One open Edit family session; its object identity guards against a late save closing a newer one. */
export interface IEditFamilyDialogSession {
  familyId: string;
}

/** Which dialog of the Items screen is open, and for which item. */
export interface IItemsScreenDialogsState {
  /** Add (no item) or edit an item */
  form: { item?: IItem } | null;
  adjusting: IItem | null;
  rowDialog: IItemRowDialog | null;
  /** The open Edit family session (spec 021 US4) */
  editingFamily: IEditFamilyDialogSession | null;
}

export interface IItemsScreenDialogs extends IItemsScreenDialogsState {
  openAdd: () => void;
  openEdit: (item: IItem) => void;
  openAdjust: (item: IItem) => void;
  openRowDialog: (rowDialog: IItemRowDialog) => void;
  openEditFamily: (familyId: string) => void;
  /** Closes Edit family; with `onlyIf`, only when that session is still the open one */
  closeEditFamily: (onlyIf?: IEditFamilyDialogSession) => void;
  closeForm: () => void;
  closeAdjust: () => void;
  /** Closes the row dialog; with `onlyIf`, only when that dialog is still the open one */
  closeRowDialog: (onlyIf?: IItemRowDialog) => void;
}
