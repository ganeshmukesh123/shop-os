import type { IItem } from "@shopos/core";
import type { IItemRowDialog } from "../../components/ItemRowDialog";

/** Which dialog of the Items screen is open, and for which item. */
export interface IItemsScreenDialogsState {
  /** Add (no item) or edit an item */
  form: { item?: IItem } | null;
  adjusting: IItem | null;
  rowDialog: IItemRowDialog | null;
  /** The family Edit family is open for (spec 021 US4) */
  editingFamilyId: string | null;
}

export interface IItemsScreenDialogs extends IItemsScreenDialogsState {
  openAdd: () => void;
  openEdit: (item: IItem) => void;
  openAdjust: (item: IItem) => void;
  openRowDialog: (rowDialog: IItemRowDialog) => void;
  openEditFamily: (familyId: string) => void;
  closeEditFamily: () => void;
  closeForm: () => void;
  closeAdjust: () => void;
  /** Closes the row dialog; with `onlyIf`, only when that dialog is still the open one */
  closeRowDialog: (onlyIf?: IItemRowDialog) => void;
}
