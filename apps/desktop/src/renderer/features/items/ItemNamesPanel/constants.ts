import type { IBarcode, ISearchName } from "@shopos/core";

/** What a new row gets until the owner picks otherwise: most shop names are Hinglish aliases. */
export const NEW_NAME_DEFAULTS: Pick<ISearchName, "language" | "kind"> = {
  language: "hinglish",
  kind: "alias",
};
export const NEW_CODE_SOURCE: IBarcode["source"] = "manufacturer";

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const ITEM_NAMES_PANEL_TEST_IDS = {
  saveButton: "item-names-panel-save-button",
} as const;
