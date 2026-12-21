import type { Ref } from "react";
import type { IItemListFamilyRow } from "@shopos/core";

export interface IFamilyRowNameProps {
  row: IItemListFamilyRow;
  isOpen: boolean;
  gridId: string;
  onToggle: () => void;
  toggleRef: Ref<HTMLButtonElement>;
}
