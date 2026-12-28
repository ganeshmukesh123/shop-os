import userEvent from "@testing-library/user-event";
import type { ITintFormulaVersion } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { NEW_YORK_SETTINGS } from "../../../../../tests/helpers/shopTimeZone";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { ShadeLibrary } from "./ShadeLibrary";
import { SHADE_LIBRARY_TEST_IDS } from "./constants";
import { SHADE_TABLE_TEST_IDS } from "./components/ShadeTable/constants";
import { FORMULA_VERSIONS_TEST_IDS } from "./components/FormulaVersions/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T096 (OD-7): a shade's formula versions, newest first per can, the current one said. */
const version = (versionNumber: number, blueMilli: number): ITintFormulaVersion => ({
  id: `sky-v${versionNumber}`,
  baseVariantId: "pastel-4l",
  baseName: "Royale Pastel 4 L",
  version: versionNumber,
  lines: [{ colorantVariantId: "blue", name: "Blue", qtyMilli: blueMilli }],
  createdAt: new Date("2026-11-29T10:00:00+05:30").getTime(),
});

describe("ShadeLibrary versions (spec 002 T096)", () => {
  it("lists the shade's versions, newest first, and says which one is current", async () => {
    installFakeShopos({
      "tint.shades.search": () => ({
        shades: [
          {
            id: "sky",
            shadeCode: "SB-01",
            shadeName: "Sky Blue",
            brandId: null,
            shadeCard: null,
            source: "library",
            customerLabel: null,
            siteLabel: null,
          },
        ],
      }),
      "tint.formulas.list": () => ({ formulas: [version(2, 13_000), version(1, 12_500)] }),
    });
    renderWithTheme(<ShadeLibrary />);
    const text = uiText.tinting.shades;

    await userEvent.type(screen.getByTestId(SHADE_LIBRARY_TEST_IDS.searchInput), "sky");
    await userEvent.click(await screen.findByTestId(SHADE_TABLE_TEST_IDS.versionsButton));

    const items = await screen.findAllByTestIdWithRole(FORMULA_VERSIONS_TEST_IDS.versionItem, {
      role: "listitem",
    });
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining("Royale Pastel 4 L, version 2"),
      expect.stringContaining("Royale Pastel 4 L, version 1"),
    ]);
    expect(items[0]!.textContent).toContain("Blue 13 ml");
    expect(items[0]!.textContent).toContain(text.current);
    expect(items[1]!.textContent).not.toContain(text.current);
  });

  it("says when each version was saved in the shop's own zone (issue 269)", async () => {
    installFakeShopos({
      "tint.shades.search": () => ({
        shades: [
          {
            id: "sky",
            shadeCode: "SB-01",
            shadeName: "Sky Blue",
            brandId: null,
            shadeCard: null,
            source: "library",
            customerLabel: null,
            siteLabel: null,
          },
        ],
      }),
      "tint.formulas.list": () => ({ formulas: [version(1, 12_500)] }),
      ...NEW_YORK_SETTINGS,
    });
    renderWithTheme(<ShadeLibrary />);

    await userEvent.type(screen.getByTestId(SHADE_LIBRARY_TEST_IDS.searchInput), "sky");
    await userEvent.click(await screen.findByTestId(SHADE_TABLE_TEST_IDS.versionsButton));

    expect(
      await screen.findByTestIdWithText(FORMULA_VERSIONS_TEST_IDS.versionItem, /saved 2026-11-28/),
    ).toBeTruthy();
  });
});
