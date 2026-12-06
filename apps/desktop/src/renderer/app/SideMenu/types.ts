import type { CubeIcon } from "@radix-ui/react-icons";
import type { Route } from "../App/types";

export interface ISideMenuProps {
  isCollapsed: boolean;
  /** The open screen */
  route: Route;
  /** Items with negative stock; shown on Items when above 0 */
  needsCorrectionCount: number;
  onNavigate: (route: Route) => void;
  onToggle: () => void;
}

/** One screen in the menu: where it goes, its name and its symbol in the rail. */
export interface ISideMenuEntry {
  route: Route;
  label: string;
  SymbolIcon: typeof CubeIcon;
}
