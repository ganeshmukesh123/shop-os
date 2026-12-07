/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const FAMILY_DETAILS_FIELDS_TEST_IDS = {
  nameInput: "family-details-fields-name-input",
  kindText: "family-details-fields-kind-text",
  unitText: "family-details-fields-unit-text",
  lockReasonText: "family-details-fields-lock-reason-text",
  select: "family-details-fields-select",
  paintList: "family-details-fields-paint-list",
} as const;

/** Radix Select needs a non-empty value, so "no category" and "no brand" use this one. */
export const NONE_VALUE = "none";

/** The longest family name core takes. */
export const MAX_NAME_LENGTH = 120;
