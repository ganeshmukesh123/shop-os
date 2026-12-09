/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const FAMILY_ITEMS_TABLE_TEST_IDS = {
  table: "family-items-table-table",
  itemRow: "family-items-table-item-row",
  newRow: "family-items-table-new-row",
  activeCheckbox: "family-items-table-active-checkbox",
  priceInput: "family-items-table-price-input",
  wasText: "family-items-table-was-text",
  stockText: "family-items-table-stock-text",
  hsnInput: "family-items-table-hsn-input",
  openingInput: "family-items-table-opening-input",
  inactiveText: "family-items-table-inactive-text",
  newBadge: "family-items-table-new-badge",
  rowErrorText: "family-items-table-row-error-text",
} as const;

/** HSN is at most 8 digits. */
export const HSN_MAX_LENGTH = 8;
