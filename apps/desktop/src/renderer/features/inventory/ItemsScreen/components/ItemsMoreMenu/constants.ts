import { uiText } from "../../../../../shared/text/strings";
import type { IItemsToolEntry } from "./types";

/** The More menu's entries, in the order the owner sees them. */
export const ITEMS_TOOLS: readonly IItemsToolEntry[] = [
  { tool: "newFamily", label: uiText.family.open },
  { tool: "import", label: uiText.importFile.open },
  { tool: "labels", label: uiText.labels.open },
  { tool: "dataIssues", label: uiText.dataIssues.open },
  { tool: "mergeLog", label: uiText.mergeLog.open },
];

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const ITEMS_MORE_MENU_TEST_IDS = {
  moreButton: "items-more-menu-more-button",
  toolItem: "items-more-menu-tool-item",
} as const;
