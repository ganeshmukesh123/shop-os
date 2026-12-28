import type { ReactNode } from "react";
import type { IGridTab } from "@shopos/core";

export interface IFamilyGridTabsProps {
  tabs: readonly IGridTab[];
  renderTable: (tabIndex: number) => ReactNode;
}
