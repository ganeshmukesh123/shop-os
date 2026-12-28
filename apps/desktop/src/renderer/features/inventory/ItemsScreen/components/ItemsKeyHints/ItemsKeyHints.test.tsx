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
      "↓ into list",
      "↑↓←→ grid cells",
      "Enter edit cell",
      "A adjust cell",
      "H history",
      "Esc back to family",
      "Ctrl+B hide or show menu",
    ]);
  });
});
