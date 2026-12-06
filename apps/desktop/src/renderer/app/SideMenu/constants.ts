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
  { route: "items", label: uiText.nav.items, SymbolIcon: CubeIcon },
  { route: "bill", label: uiText.nav.newBill, SymbolIcon: FilePlusIcon },
  { route: "bills", label: uiText.nav.bills, SymbolIcon: ReaderIcon },
  { route: "tinting", label: uiText.nav.tinting, SymbolIcon: ColorWheelIcon },
  { route: "settings", label: uiText.nav.settings, SymbolIcon: GearIcon },
];

/** Ids the tests use to find the menu's elements (shopos-testing, "Finding elements"). */
export const SIDE_MENU_TEST_IDS = {
  nav: "side-menu-nav",
  titleText: "side-menu-title-text",
  entryButton: "side-menu-entry-button",
  countBadge: "side-menu-count-badge",
  toggleButton: "side-menu-toggle-button",
} as const;
