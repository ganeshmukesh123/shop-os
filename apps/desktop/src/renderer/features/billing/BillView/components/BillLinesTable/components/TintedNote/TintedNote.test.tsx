import { screen } from "@testing-library/react";
import { renderWithTheme } from "../../../../../../../../../tests/helpers/renderWithTheme";
import { TintedNote } from "./TintedNote";

describe("TintedNote with a colorant name that looks like a pattern (issue 269)", () => {
  it("shows the mix exactly as the colorant is named", () => {
    renderWithTheme(<TintedNote colorants={[{ name: "Blue $&", qtyMilli: 12_500 }]} />);

    expect(screen.getByText(/Blue \$& 12\.5 ml/)).toBeTruthy();
  });
});
