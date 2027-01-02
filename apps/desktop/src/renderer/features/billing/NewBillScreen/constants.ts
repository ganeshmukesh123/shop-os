/** Fewer letters than this finds too many items to be useful, so nothing is looked up or shown. */
export const MIN_QUERY_LENGTH = 2;

/** The dropdown shows at most this many matches. */
export const MAX_MATCHES = 8;

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const NEW_BILL_SCREEN_TEST_IDS = {
  titleHeading: "new-bill-screen-title-heading",
  tintOnlyButton: "new-bill-screen-tint-only-button",
  shortcutsButton: "new-bill-screen-shortcuts-button",
  customerButton: "new-bill-screen-customer-button",
  tierBadge: "new-bill-screen-tier-badge",
  holdButton: "new-bill-screen-hold-button",
  recallButton: "new-bill-screen-recall-button",
} as const;
