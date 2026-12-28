import userEvent from "@testing-library/user-event";
import type { ITintRepeat, IVariant } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import {
  MORNING_IN_KOLKATA_MS,
  NEW_YORK_SETTINGS,
} from "../../../../../tests/helpers/shopTimeZone";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { RepeatShades } from "./RepeatShades";
import { REPEAT_SHADES_TEST_IDS } from "./constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T065 (FR-016): "same as last time" never bills a tinted can at the plain base price. */
const PASTEL = {
  id: "pastel-4l",
  familyId: "royale",
  displayName: "Royale Pastel 4 L",
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 145_000,
  stockMilli: 10_000,
  isActive: true,
  mergedIntoId: null,
} as unknown as IVariant;
const BILLED_SKY: ITintRepeat = {
  shade: {
    id: "sky",
    shadeCode: "C-0001",
    shadeName: "Sky Blue",
    brandId: null,
    shadeCard: null,
    source: "custom",
    customerLabel: "Sharma",
    siteLabel: null,
  },
  formula: { id: "sky-v1", shadeId: "sky", baseVariantId: "pastel-4l", version: 1, lines: [] },
  lastBilledAt: null,
  baseVariant: PASTEL,
  sourceBillLineId: "line-earlier",
  lines: [{ colorantVariantId: "blue", qtyMilli: 12_500, name: "Blue" }],
};

describe("RepeatShades (spec 002 T065)", () => {
  it("adds nothing and says why when today's tinted price cannot be found", async () => {
    installFakeShopos({
      "tint.repeat.list": () => ({ shades: [BILLED_SKY] }),
      "tint.resolve": () => {
        throw Object.assign(new Error("The tint charges could not be read."), { code: "INTERNAL" });
      },
    });
    const onAdd = vi.fn();
    renderWithTheme(<RepeatShades customerName="sharma" onAdd={onAdd} />);

    await userEvent.click(await screen.findByTestId(REPEAT_SHADES_TEST_IDS.shadeButton));

    expect(
      await screen.findByTestIdWithText(
        REPEAT_SHADES_TEST_IDS.errorMessage,
        "The tint charges could not be read.",
      ),
    ).toBeTruthy();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("says when the customer's shades cannot be read", async () => {
    installFakeShopos({
      "tint.repeat.list": () => {
        throw Object.assign(new Error("The database is busy."), { code: "INTERNAL" });
      },
    });
    renderWithTheme(<RepeatShades customerName="sharma" onAdd={vi.fn()} />);

    expect(
      await screen.findByTestIdWithText(
        REPEAT_SHADES_TEST_IDS.errorMessage,
        "The database is busy.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        REPEAT_SHADES_TEST_IDS.errorMessage,
        uiText.bill.repeat.errorLabel,
      ),
    ).toBeTruthy();
  });

  it("says when the shade was last billed in the shop's own zone (issue 269)", async () => {
    installFakeShopos({
      "tint.repeat.list": () => ({
        shades: [{ ...BILLED_SKY, lastBilledAt: MORNING_IN_KOLKATA_MS }],
      }),
      ...NEW_YORK_SETTINGS,
    });
    renderWithTheme(<RepeatShades customerName="sharma" onAdd={vi.fn()} />);

    expect(
      await screen.findByTestIdWithText(
        REPEAT_SHADES_TEST_IDS.shadeButton,
        /last billed 2026-11-28/,
      ),
    ).toBeTruthy();
  });
});
