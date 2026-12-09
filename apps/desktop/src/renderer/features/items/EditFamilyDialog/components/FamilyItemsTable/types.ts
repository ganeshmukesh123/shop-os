import type { IPreviewRow } from "../../../FamilyForm/useFamilyForm";
import type { ItemChange, NewRowChange } from "../../editFamilyUpdates";
import type { IEditFamilyForm, IEditItemRow, IRowProblem } from "../../types";

export interface IFamilyItemsTableProps {
  form: Pick<IEditFamilyForm, "items" | "newRows">;
  /** Each row's problem, from the form's checks or the refused save */
  problems: readonly IRowProblem[];
  onItemChange: (variantId: string, change: ItemChange) => void;
  onNewRowChange: (axisSignature: string, change: NewRowChange) => void;
}

/** The message for one field of one row, if it has one. */
export type ProblemOf = (field: string) => string | undefined;

export interface IExistingItemRowProps {
  item: IEditItemRow;
  problemOf: ProblemOf;
  onChange: (change: ItemChange) => void;
}

export interface INewItemRowProps {
  row: IPreviewRow;
  problemOf: ProblemOf;
  onChange: (change: NewRowChange) => void;
}

export interface ICellInputProps {
  testId: string;
  label: string;
  value: string;
  problem: string | undefined;
  onChange: (value: string) => void;
  /** Grey hint inside the empty field (uiText.placeholders) */
  placeholder: string;
  maxLength?: number;
}

export interface IProblemTextProps {
  problem: string | undefined;
}

export interface INameCellProps {
  name: string;
  /** A word under the name, such as "will be inactive" */
  note?: string;
  problem: string | undefined;
}

export interface IPriceCellProps {
  itemName: string;
  priceText: string;
  /** The saved price of an existing item; a new item has none */
  wasPaise?: number;
  problem: string | undefined;
  onChange: (priceText: string) => void;
}

export interface IHsnCellProps {
  itemName: string;
  hsnText: string;
  problem: string | undefined;
  onChange: (hsnText: string) => void;
}
