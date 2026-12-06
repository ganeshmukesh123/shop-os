import type { ExceptionStatus } from "@shopos/core";

export const ISSUE_TABS: readonly ExceptionStatus[] = ["open", "resolved"];

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const DATA_ISSUES_BUTTON_TEST_IDS = {
  openButton: "data-issues-button-open-button",
} as const;

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const DATA_ISSUES_DIALOG_TEST_IDS = {
  resolvedTab: "data-issues-dialog-resolved-tab",
} as const;
