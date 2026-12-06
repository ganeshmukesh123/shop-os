import type { ReactNode } from "react";
import type { IItemListItemRow } from "@shopos/core";

export interface IItemRowProps {
  row: IItemListItemRow;
  /** Adjust stock and the ⋯ menu, built by the screen that owns the dialogs */
  actions: ReactNode;
}
