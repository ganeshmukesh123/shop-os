import type { IItemSearchRow, IItem } from "@shopos/core";
import type { ITintedPick } from "../../hooks/useBillForm/types";

export interface IFamilyPickerProps {
  row: IItemSearchRow;
  customerName: string;
  onClose: () => void;
  onPickItem: (item: IItem) => void;
  onPickTinted: (item: IItem, pick: ITintedPick) => void;
}
