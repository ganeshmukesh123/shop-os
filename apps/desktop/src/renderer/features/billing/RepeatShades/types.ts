import type { IItem } from "@shopos/core";
import type { ITintedPick } from "../NewBillScreen/hooks/useBillForm/types";

export interface IRepeatShadesProps {
  customerName: string;
  onAdd: (item: IItem, pick: ITintedPick) => void;
}
