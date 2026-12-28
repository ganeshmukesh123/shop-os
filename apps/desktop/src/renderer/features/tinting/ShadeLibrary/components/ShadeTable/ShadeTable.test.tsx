import type { ITintShade } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { SHADE_TABLE_TEST_IDS } from "./constants";
import { ShadeTable } from "./ShadeTable";

/** Spec 002 T066: each shade says whether it is the library's or whose custom shade it is. */
const shadeOf = (shadeName: string, overrides: Partial<ITintShade>): ITintShade => ({
  id: shadeName,
  shadeCode: shadeName,
  shadeName,
  brandId: null,
  shadeCard: null,
  source: "custom",
  customerLabel: null,
  siteLabel: null,
  ...overrides,
});

function renderTable(shades: ITintShade[]) {
  renderWithTheme(<ShadeTable shades={shades} onVersions={vi.fn()} />);
}

describe("ShadeTable (spec 002 T066)", () => {
  it("says Library for a library shade", () => {
    renderTable([shadeOf("Sky Blue", { source: "library" })]);

    expect(screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.kindCell, "Library")).toBeTruthy();
  });

  it("says whose a custom shade is: the customer, else the site, else nobody", () => {
    renderTable([
      shadeOf("Sharma white", { customerLabel: "Sharma" }),
      shadeOf("Plot 4 grey", { siteLabel: "Plot 4" }),
      shadeOf("Unlabelled", {}),
    ]);

    expect(
      screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.kindCell, "Custom: Sharma"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.kindCell, "Custom: Plot 4"),
    ).toBeTruthy();
    expect(screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.kindCell, "Custom:")).toBeTruthy();
  });

  it("shows a customer name exactly as typed, even with replacement characters", () => {
    renderTable([shadeOf("Odd", { customerLabel: "Sharma & Sons $&" })]);

    expect(
      screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.kindCell, "Custom: Sharma & Sons $&"),
    ).toBeTruthy();
  });
});
