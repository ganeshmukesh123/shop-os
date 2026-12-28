import type { ISideMenuEntry } from "../../types";

export interface ISideMenuEntryProps {
  entry: ISideMenuEntry;
  isCollapsed: boolean;
  isCurrent: boolean;
  /** Items needing correction (0: no count) */
  count: number;
  onSelect: () => void;
}
