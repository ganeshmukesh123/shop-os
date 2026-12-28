import type { IItemImportPreview, ILikelyDuplicate } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { CLOCK_WARNINGS_TEST_IDS } from "../../../../../app/ClockWarnings/constants";
import { ITEM_CHECKS_TEST_IDS } from "./constants";
import { ItemChecks } from "./ItemChecks";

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

    expect(screen.queryByTestId(ITEM_CHECKS_TEST_IDS.groupText)).toBeNull();
    expect(screen.queryByTestId(ITEM_CHECKS_TEST_IDS.noteMessage)).toBeNull();
    expect(screen.queryByTestId(CLOCK_WARNINGS_TEST_IDS.warningMessage)).toBeNull();
  });

  it("shows names and units exactly as typed, even with $& and $$ replacement characters", () => {
    const clamp = { displayName: "Clamp $& $$ 1in" } as ILikelyDuplicate;
    renderWithTheme(
      <ItemChecks
        preview={{
          ...CLEAN,
          duplicateGroups: [{ rows: [2], existing: [clamp] }],
          missingUnits: ["roll $& $$"],
          alreadyInShop: [4, 5],
        }}
      />,
    );

    expect(
      screen.getByTestIdWithText(
        ITEM_CHECKS_TEST_IDS.groupText,
        "Row 2 looks like Clamp $& $$ 1in, already in the shop",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        ITEM_CHECKS_TEST_IDS.noteMessage,
        /Units the shop does not have yet: roll \$& \$\$/,
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        ITEM_CHECKS_TEST_IDS.noteMessage,
        /2 rows are items the shop already has/,
      ),
    ).toBeTruthy();
  });

  it("says rows that look like each other when the shop has no such item yet", () => {
    renderWithTheme(
      <ItemChecks preview={{ ...CLEAN, duplicateGroups: [{ rows: [2, 3], existing: [] }] }} />,
    );

    expect(
      screen.getByTestIdWithText(
        ITEM_CHECKS_TEST_IDS.groupText,
        "Rows 2, 3 look like the same item",
      ),
    ).toBeTruthy();
  });
});
