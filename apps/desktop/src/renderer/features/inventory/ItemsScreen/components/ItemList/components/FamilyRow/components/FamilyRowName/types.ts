import type { IItemListFamilyRow } from "@shopos/core";

export interface IFamilyRowNameProps {
  row: IItemListFamilyRow;
  isOpen: boolean;
  onToggle: () => void;
}
