import { renderWithTheme } from "../../../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../../../tests/helpers/testIdQueries";
import { TINTED_NOTE_TEST_IDS } from "./constants";
import { TintedNote } from "./TintedNote";

describe("TintedNote with a colorant name that looks like a pattern (issue 269)", () => {
  it("shows the mix exactly as the colorant is named", () => {
    renderWithTheme(<TintedNote colorants={[{ name: "Blue $&", qtyMilli: 12_500 }]} />);

    expect(
      screen.getByTestIdWithText(TINTED_NOTE_TEST_IDS.mixText, /Blue \$& 12\.5 ml/),
    ).toBeTruthy();
  });
});
