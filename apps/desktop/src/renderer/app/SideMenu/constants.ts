import {
  ColorWheelIcon,
  CubeIcon,
  FilePlusIcon,
  GearIcon,
  ReaderIcon,
} from "@radix-ui/react-icons";
import { uiText } from "../../shared/text/strings";
import type { ISideMenuEntry } from "./types";

/** The menu's screens in order, with their rail symbols (spec 019 contracts/side-menu.md). */
export const SIDE_MENU_ENTRIES: readonly ISideMenuEntry[] = [
  { route: "items", label: uiText.nav.items, Symbol: CubeIcon },
  { route: "bill", label: uiText.nav.newBill, Symbol: FilePlusIcon },
  { route: "bills", label: uiText.nav.bills, Symbol: ReaderIcon },
  { route: "tinting", label: uiText.nav.tinting, Symbol: ColorWheelIcon },
  { route: "settings", label: uiText.nav.settings, Symbol: GearIcon },
];

/** Ids the tests use to find the menu's elements (shopos-testing, "Finding elements"). */
export const SIDE_MENU_TEST_IDS = {
  nav: "side-menu-nav",
  entryButton: "side-menu-entry-button",
  countBadge: "side-menu-count-badge",
  toggleButton: "side-menu-toggle-button",
} as const;
