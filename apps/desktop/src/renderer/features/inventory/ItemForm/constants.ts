/** The unit list's last choice, "Custom…": the unit name is then typed into its own field. */
export const CUSTOM_UNIT_OPTION = "__custom__";

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const ITEM_FORM_TEST_IDS = {
  dialog: "item-form-dialog",
  itemNameInput: "item-form-item-name-input",
  sellingPriceInput: "item-form-selling-price-input",
  openingQuantityInput: "item-form-opening-quantity-input",
  currentStockText: "item-form-current-stock-text",
  cancelButton: "item-form-cancel-button",
  saveButton: "item-form-save-button",
} as const;
