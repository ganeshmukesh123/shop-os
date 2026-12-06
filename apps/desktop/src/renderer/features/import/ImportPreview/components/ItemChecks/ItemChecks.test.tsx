import { screen } from "@testing-library/react";
import type { IItemImportPreview } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../../../shared/text/strings";
import { ItemChecks } from "./ItemChecks";
import { CLOCK_WARNINGS_TEST_IDS } from "../../../../../app/ClockWarnings/constants";

/** Spec 002 T080 (FR-011): a clean file shows no duplicate, unit or already-in-shop notes. */
const CLEAN: IItemImportPreview = {
  previewId: "preview-clean",
  rowsOk: 3,
  errors: [],
  duplicateGroups: [],
  missingUnits: [],
  alreadyInShop: [],
};

describe("ItemChecks (spec 002 T080)", () => {
  it("shows nothing to check for a clean file", () => {
    renderWithTheme(<ItemChecks preview={CLEAN} />);

    expect(screen.queryByText(uiText.importFile.duplicatesTitle)).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByTestId(CLOCK_WARNINGS_TEST_IDS.warningMessage)).toBeNull();
  });
});
