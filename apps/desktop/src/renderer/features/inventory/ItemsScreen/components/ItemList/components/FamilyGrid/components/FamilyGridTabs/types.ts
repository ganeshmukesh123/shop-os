import type { ReactNode } from "react";
import type { IGridTab } from "@shopos/core";

export interface IFamilyGridTabsProps {
  tabs: readonly IGridTab[];
  /** The tab open first: the one holding the item to focus */
  firstTabIndex: number;
  renderTable: (tabIndex: number) => ReactNode;
}
