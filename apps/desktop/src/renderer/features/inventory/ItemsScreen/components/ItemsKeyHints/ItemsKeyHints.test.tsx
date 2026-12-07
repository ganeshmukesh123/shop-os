import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { ITEMS_KEY_HINTS_TEST_IDS as TEST_IDS } from "./constants";
import { ItemsKeyHints } from "./ItemsKeyHints";

/** The keys of the Items screen under its list (spec 021, design board 2). */
describe("ItemsKeyHints", () => {
  it("lists each key with what it does", () => {
    renderWithTheme(<ItemsKeyHints />);

    expect(screen.getAllByTestId(TEST_IDS.hint).map((hint) => hint.textContent)).toEqual([
      "/ search",
      "↑↓ rows",
      "←→ grid cells",
      "Enter edit",
      "A adjust stock",
      "H history",
      "Ctrl+B hide or show menu",
    ]);
  });
});
