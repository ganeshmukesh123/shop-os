/** Bills shown at once; `total` still counts every match, and the screen says when there are more. */
export const BILLS_PAGE_LIMIT = 100;

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const BILLS_SCREEN_TEST_IDS = {
  titleHeading: "bills-screen-title-heading",
  countText: "bills-screen-count-text",
  errorMessage: "bills-screen-error-message",
  emptyText: "bills-screen-empty-text",
} as const;
