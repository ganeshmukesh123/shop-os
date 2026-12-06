import userEvent from "@testing-library/user-event";
import type { IFamilyDetail, IVariant } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { TintPicker } from "./TintPicker";
import { TINT_PICKER_TEST_IDS } from "./constants";
import { SHADE_FINDER_TEST_IDS } from "./components/ShadeFinder/constants";
import { CHOICE_LIST_TEST_IDS } from "./components/ChoiceList/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T064: a failed read on the tinting desk is shown, never silently dropped. */
const text = uiText.bill.tintPicker;
const PASTEL = {
  id: "pastel-4l",
  familyId: "royale",
  displayName: "Royale Pastel 4 L",
  isActive: true,
  mergedIntoId: null,
} as unknown as IVariant;
const failWith = (message: string) => () => {
  throw Object.assign(new Error(message), { code: "INTERNAL" });
};

function renderPicker(handlers: FakeCommandHandlers) {
  installFakeShopos({
    "families.get": () => ({ variants: [PASTEL] }) as unknown as IFamilyDetail,
    "tint.shades.search": () => ({ shades: [] }),
    ...handlers,
  });
  renderWithTheme(
    <TintPicker familyId="royale" title="Royale" onAdd={vi.fn()} onClose={vi.fn()} />,
  );
}

describe("TintPicker failures (spec 002 T064)", () => {
  it("says when the product's cans cannot be read", async () => {
    renderPicker({ "families.get": failWith("The cans could not be read.") });

    expect(
      await screen.findByTestIdWithText(
        TINT_PICKER_TEST_IDS.errorMessage,
        "The cans could not be read.",
      ),
    ).toBeTruthy();
  });

  it("says when the shade search fails, not that no shade matches", async () => {
    renderPicker({ "tint.shades.search": failWith("The shade list could not be read.") });

    await userEvent.type(await screen.findByTestId(SHADE_FINDER_TEST_IDS.searchInput), "sky");

    expect(
      await screen.findByTestIdWithText(
        SHADE_FINDER_TEST_IDS.errorMessage,
        "The shade list could not be read.",
      ),
    ).toBeTruthy();
    expect(screen.queryByTestIdWithText(CHOICE_LIST_TEST_IDS.emptyText, text.noShades)).toBeNull();
  });
});
