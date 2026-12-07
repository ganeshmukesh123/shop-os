import type { ReactNode } from "react";
import type { IItemListFamilyRow } from "@shopos/core";

export interface IFamilyRowProps {
  row: IItemListFamilyRow;
  isOpen: boolean;
  onToggle: () => void;
  /** Opens Edit family for this family (spec 021 US4) */
  onEditFamily: () => void;
  /** The family's grid, shown under the row while it is open */
  children: ReactNode;
}
