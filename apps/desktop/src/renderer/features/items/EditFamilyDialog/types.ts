import type { IFamilyDetail } from "@shopos/core";
import type { IPreviewRow } from "../FamilyForm/useFamilyForm";
import type { INamedOption } from "./components/FamilyDetailsFields/types";
import type { EditFamilyState } from "./hooks/useEditFamily";

/** A new combination row in Edit family (add-only, so always included without an isChosen tick). */
export type IEditNewRow = Omit<IPreviewRow, "isChosen">;

/** One existing item as the form shows it: what was saved beside what is typed. */
export interface IEditItemRow {
  variantId: string;
  displayName: string;
  /** The saved price, shown as "was ₹1,420.00" once the typed price differs */
  wasPaise: number;
  priceText: string;
  hsnText: string;
  isActive: boolean;
  /** Saved active: unticking it then reads "will be inactive" */
  wasActive: boolean;
  /** Read-only: stock changes only through Adjust stock (FR-015) */
  stockMilli: number;
  unit: string;
}

/** Everything the Edit family form holds, as typed (spec 021 US4). */
export interface IEditFamilyForm {
  name: string;
  /** "" means none, as in the New family form */
  categoryId: string;
  brandId: string;
  items: IEditItemRow[];
  /** The values typed to add, per attribute: { pack_size: "10 L, 20 L" } */
  newValuesText: Record<string, string>;
  /** The new combinations "Show combinations" listed, each needing a price */
  newRows: IEditNewRow[];
}

/** What is wrong with one row: its key (item id or combination) and the field to fix. */
export interface IRowProblem {
  rowKey: string;
  field: string;
  message: string;
  /** The refusal's code when the main process refused the save */
  code?: string;
}

export interface IEditFamilyDialogProps {
  familyId: string;
  onClose: () => void;
  /** After a save: the list, the counts and an open grid read again */
  onSaved: () => void;
}

export interface IEditFamilyFooterProps {
  summaryText: string;
  errorText: string | null;
  canSave: boolean;
  isBusy: boolean;
  onClose: () => void;
  onSave: () => void;
}

export interface IDiscardChangesDialogProps {
  isOpen: boolean;
  familyName: string;
  onDiscard: () => void;
  onKeepEditing: () => void;
}

export interface IEditFamilyBodyProps {
  /** Null until families.get answers */
  detail: IFamilyDetail | null;
  form: IEditFamilyForm | null;
  edit: EditFamilyState;
  lists: { categories: readonly INamedOption[]; brands: readonly INamedOption[] };
}
