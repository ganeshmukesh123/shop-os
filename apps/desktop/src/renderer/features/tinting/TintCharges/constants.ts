/** The declared units a tint charge can be for; the codes match the declared-unit list (FR-009). */
export const CHARGE_UNITS = ["litre", "ml", "kg"] as const;
/** A new row starts in litres, the unit of most paint cans (4 L, 10 L, 20 L). */
export const DEFAULT_CHARGE_UNIT = "litre";

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const TINT_CHARGES_TEST_IDS = {
  loadErrorMessage: "tint-charges-load-error-message",
  errorMessage: "tint-charges-error-message",
  addAPackSizeButton: "tint-charges-add-apack-size-button",
  saveChargesButton: "tint-charges-save-charges-button",
} as const;
