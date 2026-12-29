import userEvent from "@testing-library/user-event";
import type { ITintShade } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { TINT_DESK_TEST_IDS } from "../../billing/TintDesk/constants";
import { ShadeLibrary } from "./ShadeLibrary";
import { SHADE_LIBRARY_TEST_IDS as TEST_IDS } from "./constants";
import { SHADE_TABLE_TEST_IDS } from "./components/ShadeTable/constants";

/** Spec 020 M4 (US5, T041–T043): machine-tint Shades tab with brand, last price, Add shade, and conditional formulas. */
const MACHINE_SHADE: ITintShade = {
  id: "shade-7241",
  shadeCode: "7241",
  shadeName: "Magnolia Mist",
  brandId: "brand-ap",
  brandName: "Asian Paints",
  shadeCard: null,
  source: "library",
  customerLabel: null,
  siteLabel: null,
  lastAmountPaise: 145_000,
  hasFormula: false,
};

const FORMULA_SHADE: ITintShade = {
  ...MACHINE_SHADE,
  id: "shade-sky",
  shadeCode: "8100",
  shadeName: "Sky Blue",
  lastAmountPaise: null,
  hasFormula: true,
};

describe("ShadeLibrary machine-tint mode (spec 020 US5 T041)", () => {
  it("shows brand and last machine price, and hides formula Versions column when no shade has a formula", async () => {
    installFakeShopos({
      "catalogue.brands.list": () => ({ brands: [{ id: "brand-ap", name: "Asian Paints" }] }),
      "tint.shades.search": () => ({ shades: [MACHINE_SHADE] }),
    });
    renderWithTheme(<ShadeLibrary />);

    await userEvent.type(screen.getByTestId(TEST_IDS.searchInput), "7241");

    expect(
      await screen.findByTestIdWithText(SHADE_TABLE_TEST_IDS.brandCell, "Asian Paints"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.lastPriceCell, "₹1,450.00"),
    ).toBeTruthy();
    expect(screen.queryByTestId(SHADE_TABLE_TEST_IDS.versionsHeader)).toBeNull();
    expect(screen.queryByTestId(SHADE_TABLE_TEST_IDS.versionsButton)).toBeNull();
  });

  it("shows Versions column when at least one shade has a formula", async () => {
    installFakeShopos({
      "catalogue.brands.list": () => ({ brands: [{ id: "brand-ap", name: "Asian Paints" }] }),
      "tint.shades.search": () => ({ shades: [MACHINE_SHADE, FORMULA_SHADE] }),
    });
    renderWithTheme(<ShadeLibrary />);

    await userEvent.type(screen.getByTestId(TEST_IDS.searchInput), "8");

    expect(await screen.findByTestId(SHADE_TABLE_TEST_IDS.versionsHeader)).toBeTruthy();
    expect(screen.getAllByTestId(SHADE_TABLE_TEST_IDS.versionsButton)).toHaveLength(2);
  });

  it("adds a new shade inline and immediately displays it in the table", async () => {
    installFakeShopos({
      "catalogue.brands.list": () => ({ brands: [{ id: "brand-ap", name: "Asian Paints" }] }),
      "tint.shades.search": () => ({ shades: [] }),
      "tint.shades.add": () => ({
        shade: {
          id: "shade-new",
          brandId: "brand-ap",
          brandName: "Asian Paints",
          code: "9001",
          name: "Ivory Mist",
        },
      }),
    });
    renderWithTheme(<ShadeLibrary />);

    await userEvent.click(screen.getByTestId(TEST_IDS.addShadeButton));
    await userEvent.type(screen.getByTestId(TINT_DESK_TEST_IDS.addShadeCodeInput), "9001");
    await userEvent.type(screen.getByTestId(TINT_DESK_TEST_IDS.addShadeNameInput), "Ivory Mist");
    await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.saveShadeButton));

    expect(
      await screen.findByTestIdWithText(SHADE_TABLE_TEST_IDS.nameRowHeader, "Ivory Mist"),
    ).toBeTruthy();
    expect(screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.codeCell, "9001")).toBeTruthy();
  });
});
