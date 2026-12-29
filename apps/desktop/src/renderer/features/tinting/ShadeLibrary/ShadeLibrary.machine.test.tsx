import userEvent from "@testing-library/user-event";
import type { ITintFormulaVersion, ITintShade } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";
import { TINT_DESK_TEST_IDS } from "../../billing/TintDesk/constants";
import { ShadeLibrary } from "./ShadeLibrary";
import { SHADE_LIBRARY_TEST_IDS as TEST_IDS } from "./constants";
import { FORMULA_VERSIONS_TEST_IDS } from "./components/FormulaVersions/constants";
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

const BERGER_FORMULA_SHADE: ITintShade = {
  ...FORMULA_SHADE,
  id: "shade-bg-5500",
  shadeCode: "5500",
  shadeName: "Ocean Mist",
  brandId: "brand-bg",
  brandName: "Berger",
};

const PRICED_FORMULA_SHADE: ITintShade = {
  ...MACHINE_SHADE,
  lastAmountPaise: 145_000,
  hasFormula: true,
};

const TWO_BRANDS = [
  { id: "brand-ap", name: "Asian Paints" },
  { id: "brand-bg", name: "Berger" },
];

const SAMPLE_FORMULA: ITintFormulaVersion = {
  id: "formula-sky-v1",
  baseVariantId: "pastel-4l",
  baseName: "Royale Pastel 4 L",
  version: 1,
  lines: [{ colorantVariantId: "blue", name: "Blue", qtyMilli: 12_000 }],
  createdAt: new Date("2026-12-01T10:00:00+05:30").getTime(),
};

async function selectBrandFilter(brandName: string) {
  await userEvent.click(screen.getByTestId(TEST_IDS.brandFilter));
  await userEvent.click(
    await screen.findByTestIdWithRole(TEST_IDS.brandOption, { role: "option", name: brandName }),
  );
}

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

  it("shows Versions column in mixed results but renders the button only on rows with a formula", async () => {
    installFakeShopos({
      "catalogue.brands.list": () => ({ brands: [{ id: "brand-ap", name: "Asian Paints" }] }),
      "tint.shades.search": () => ({ shades: [MACHINE_SHADE, FORMULA_SHADE] }),
    });
    renderWithTheme(<ShadeLibrary />);

    await userEvent.type(screen.getByTestId(TEST_IDS.searchInput), "8");

    expect(await screen.findByTestId(SHADE_TABLE_TEST_IDS.versionsHeader)).toBeTruthy();
    expect(screen.getAllByTestId(SHADE_TABLE_TEST_IDS.versionsButton)).toHaveLength(1);
    const machineRow = screen
      .getByTestIdWithText(SHADE_TABLE_TEST_IDS.nameRowHeader, "Magnolia Mist")
      .closest("tr")!;
    const formulaRow = screen
      .getByTestIdWithText(SHADE_TABLE_TEST_IDS.nameRowHeader, "Sky Blue")
      .closest("tr")!;
    expect(within(machineRow).queryByTestId(SHADE_TABLE_TEST_IDS.versionsButton)).toBeNull();
    expect(within(formulaRow).getByTestId(SHADE_TABLE_TEST_IDS.versionsButton)).toBeTruthy();
    expect(machineRow.children).toHaveLength(formulaRow.children.length);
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

  it("clears open formula versions when filtering to another brand that also has a formula", async () => {
    installFakeShopos({
      "catalogue.brands.list": () => ({ brands: TWO_BRANDS }),
      "tint.shades.search": (input) => ({
        shades: input.brandId === "brand-bg" ? [BERGER_FORMULA_SHADE] : [FORMULA_SHADE],
      }),
      "tint.formulas.list": () => ({ formulas: [SAMPLE_FORMULA] }),
    });
    renderWithTheme(<ShadeLibrary />);

    await selectBrandFilter("Asian Paints");
    await userEvent.click(await screen.findByTestId(SHADE_TABLE_TEST_IDS.versionsButton));
    expect(
      await screen.findByTestIdWithText(FORMULA_VERSIONS_TEST_IDS.versionItem, /Royale Pastel 4 L/),
    ).toBeTruthy();

    await selectBrandFilter("Berger");

    expect(
      await screen.findByTestIdWithText(SHADE_TABLE_TEST_IDS.nameRowHeader, "Ocean Mist"),
    ).toBeTruthy();
    expect(screen.queryByTestId(FORMULA_VERSIONS_TEST_IDS.versionItem)).toBeNull();
  });

  it("shows duplicate notice and preserves price and formula when duplicating a visible shade", async () => {
    installFakeShopos({
      "catalogue.brands.list": () => ({ brands: TWO_BRANDS }),
      "tint.shades.search": () => ({ shades: [PRICED_FORMULA_SHADE] }),
      "tint.shades.add": () => {
        throw Object.assign(new Error("Shade already exists"), {
          code: "SHADE_EXISTS",
          details: {
            shade: {
              id: PRICED_FORMULA_SHADE.id,
              brandId: "brand-ap",
              brandName: "Asian Paints",
              code: "7241",
              name: "Magnolia Mist",
            },
          },
        });
      },
    });
    renderWithTheme(<ShadeLibrary />);

    await selectBrandFilter("Asian Paints");
    expect(
      await screen.findByTestIdWithText(SHADE_TABLE_TEST_IDS.lastPriceCell, "₹1,450.00"),
    ).toBeTruthy();

    await userEvent.click(screen.getByTestId(TEST_IDS.addShadeButton));
    await userEvent.type(screen.getByTestId(TINT_DESK_TEST_IDS.addShadeCodeInput), "7241");
    await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.saveShadeButton));

    expect(
      await screen.findByTestIdWithText(TEST_IDS.noticeMessage, /Asian Paints 7241/),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.lastPriceCell, "₹1,450.00"),
    ).toBeTruthy();
    expect(screen.getByTestId(SHADE_TABLE_TEST_IDS.versionsButton)).toBeTruthy();
  });

  it("refetches the actual row with price and formula when duplicating a shade not yet listed", async () => {
    installFakeShopos({
      "catalogue.brands.list": () => ({ brands: TWO_BRANDS }),
      "tint.shades.search": (input) => ({
        shades:
          input.query === "7241" && input.brandId === "brand-ap" ? [PRICED_FORMULA_SHADE] : [],
      }),
      "tint.shades.add": () => {
        throw Object.assign(new Error("Shade already exists"), {
          code: "SHADE_EXISTS",
          details: {
            shade: {
              id: PRICED_FORMULA_SHADE.id,
              brandId: "brand-ap",
              brandName: "Asian Paints",
              code: "7241",
              name: "Magnolia Mist",
            },
          },
        });
      },
    });
    renderWithTheme(<ShadeLibrary />);

    await userEvent.click(screen.getByTestId(TEST_IDS.addShadeButton));
    await userEvent.type(screen.getByTestId(TINT_DESK_TEST_IDS.addShadeCodeInput), "7241");
    await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.saveShadeButton));

    expect(
      await screen.findByTestIdWithText(TEST_IDS.noticeMessage, /Asian Paints 7241/),
    ).toBeTruthy();
    expect(
      await screen.findByTestIdWithText(SHADE_TABLE_TEST_IDS.lastPriceCell, "₹1,450.00"),
    ).toBeTruthy();
    expect(screen.getByTestId(SHADE_TABLE_TEST_IDS.versionsButton)).toBeTruthy();
  });

  it("does not inject a shade added under another brand into the active brand filter", async () => {
    const addedBergerRow: ITintShade = {
      ...MACHINE_SHADE,
      id: "shade-bg-9900",
      shadeCode: "9900",
      shadeName: "Coral Reef",
      brandId: "brand-bg",
      brandName: "Berger",
      lastAmountPaise: null,
    };
    installFakeShopos({
      "catalogue.brands.list": () => ({ brands: TWO_BRANDS }),
      "tint.shades.search": (input) => ({
        shades: input.brandId === "brand-bg" ? [addedBergerRow] : [MACHINE_SHADE],
      }),
      "tint.shades.add": () => ({
        shade: {
          id: "shade-bg-9900",
          brandId: "brand-bg",
          brandName: "Berger",
          code: "9900",
          name: "Coral Reef",
        },
      }),
    });
    renderWithTheme(<ShadeLibrary />);

    await selectBrandFilter("Asian Paints");
    expect(
      await screen.findByTestIdWithText(SHADE_TABLE_TEST_IDS.nameRowHeader, "Magnolia Mist"),
    ).toBeTruthy();

    await userEvent.click(screen.getByTestId(TEST_IDS.addShadeButton));
    await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.addShadeBrandSelect));
    await userEvent.click(await screen.findByRole("option", { name: "Berger" }));
    await userEvent.type(screen.getByTestId(TINT_DESK_TEST_IDS.addShadeCodeInput), "9900");
    await userEvent.type(screen.getByTestId(TINT_DESK_TEST_IDS.addShadeNameInput), "Coral Reef");
    await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.saveShadeButton));

    expect(await screen.findByTestIdWithText(TEST_IDS.noticeMessage, /Berger 9900/)).toBeTruthy();
    expect(
      screen.queryByTestIdWithText(SHADE_TABLE_TEST_IDS.nameRowHeader, "Coral Reef"),
    ).toBeNull();
    expect(
      screen.getByTestIdWithText(SHADE_TABLE_TEST_IDS.nameRowHeader, "Magnolia Mist"),
    ).toBeTruthy();

    await selectBrandFilter("Berger");
    expect(
      await screen.findByTestIdWithText(SHADE_TABLE_TEST_IDS.nameRowHeader, "Coral Reef"),
    ).toBeTruthy();
    expect(screen.queryByTestId(TEST_IDS.noticeMessage)).toBeNull();

    await selectBrandFilter("All brands");
    expect(screen.queryByTestId(SHADE_TABLE_TEST_IDS.nameRowHeader)).toBeNull();
  });
});
