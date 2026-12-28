import userEvent from "@testing-library/user-event";
import type { IItemSearchRow, ITintShade } from "@shopos/core";
import { errorSaidFor } from "../../../../../../../tests/helpers/errorSaidFor";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../../../shared/text/strings";
import { CustomShadeForm } from "./CustomShadeForm";
import { LABELLED_FIELD_TEST_IDS } from "../LabelledField/constants";
import { COLORANT_FINDER_TEST_IDS } from "../ColorantFinder/constants";
import { COLORANT_LINES_TEST_IDS } from "../ColorantLines/constants";
import { SHADE_FORM_ACTIONS_TEST_IDS } from "../ShadeFormActions/constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

/** Spec 002 T064 (FR-016): one Save makes one custom shade for Sharma's Royale White 1 L. */
const text = uiText.bill.tintPicker;
const BLUE_ROW: IItemSearchRow = {
  kind: "variant",
  id: "blue",
  displayName: "Blue",
  matchedBy: "whole_word",
  stockMilli: 1_000_000,
  pricePaise: 300,
  item: buildItem({ id: "blue", name: "Blue", unit: "ml", allowsDecimal: true }),
};

/** tint.customShade.save never answers, so the form stays in "saving". */
function renderForm() {
  const fake = installFakeShopos({
    "items.search": () => ({ results: [BLUE_ROW] }),
    "tint.customShade.save": () => new Promise<never>(() => {}),
  });
  renderWithTheme(
    <CustomShadeForm
      baseVariantId="white-1l"
      customerName="Sharma"
      onSaved={vi.fn<(shade: ITintShade) => void>()}
      onCancel={vi.fn()}
    />,
  );
  return fake;
}

async function addBlue() {
  await userEvent.type(
    screen.getByTestIdWithRole(LABELLED_FIELD_TEST_IDS.input, {
      role: "textbox",
      name: text.custom.findColorant,
    }),
    "blue",
  );
  await userEvent.click(await screen.findByTestId(COLORANT_FINDER_TEST_IDS.addColorantButton));
}

async function fillShade() {
  await userEvent.type(
    screen.getByTestIdWithRole(LABELLED_FIELD_TEST_IDS.input, {
      role: "textbox",
      name: text.custom.name,
    }),
    "Sharma off-white",
  );
  await addBlue();
  await userEvent.type(screen.getByTestId(COLORANT_LINES_TEST_IDS.mlInput), "5");
}

const saveCalls = (fake: ReturnType<typeof installFakeShopos>) =>
  fake.calls.filter((fakeCall) => fakeCall.commandName === "tint.customShade.save");

describe("CustomShadeForm (spec 002 T064)", () => {
  it("saves once on a double click and blocks Save and Back until the save ends", async () => {
    const fake = renderForm();
    await fillShade();

    await userEvent.dblClick(screen.getByTestId(SHADE_FORM_ACTIONS_TEST_IDS.saveShadeButton));

    expect(saveCalls(fake)).toHaveLength(1);
    expect(
      screen.getByTestId(SHADE_FORM_ACTIONS_TEST_IDS.saveShadeButton).hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen.getByTestId(SHADE_FORM_ACTIONS_TEST_IDS.backButton).hasAttribute("disabled"),
    ).toBe(true);
  });

  it("removes a colorant added by mistake", async () => {
    renderForm();
    await addBlue();

    await userEvent.click(screen.getByTestId(COLORANT_LINES_TEST_IDS.removeButton));

    expect(screen.queryByTestId(COLORANT_LINES_TEST_IDS.mlInput)).toBeNull();
  });

  it("says when the colorant search fails", async () => {
    installFakeShopos({
      "items.search": () => {
        throw Object.assign(new Error("The items could not be read."), { code: "INTERNAL" });
      },
    });
    renderWithTheme(
      <CustomShadeForm
        baseVariantId="white-1l"
        customerName=""
        onSaved={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    await userEvent.type(
      screen.getByTestIdWithRole(LABELLED_FIELD_TEST_IDS.input, {
        role: "textbox",
        name: text.custom.findColorant,
      }),
      "blue",
    );

    expect(
      await screen.findByTestIdWithText(
        COLORANT_FINDER_TEST_IDS.errorMessage,
        "The items could not be read.",
      ),
    ).toBeTruthy();
  });
});

describe("CustomShadeForm says which fields are missing (issue 269)", () => {
  const field = (name: string) =>
    screen.getByTestIdWithRole(LABELLED_FIELD_TEST_IDS.input, { role: "textbox", name });
  const mlBox = () => screen.getByTestId(COLORANT_LINES_TEST_IDS.mlInput);
  const save = () =>
    userEvent.click(screen.getByTestId(SHADE_FORM_ACTIONS_TEST_IDS.saveShadeButton));

  it("marks the empty name and the colorant search when Save has nothing", async () => {
    renderForm();
    expect(field(text.custom.name).getAttribute("aria-invalid")).toBeNull();

    await save();

    expect(errorSaidFor(field(text.custom.name))).toContain(text.custom.incomplete);
    expect(errorSaidFor(field(text.custom.findColorant))).toContain(text.custom.incomplete);
    expect(field(text.custom.customer).getAttribute("aria-invalid")).toBeNull();
  });

  it("marks a colorant with no amount, clears on edit, and does not re-mark mid-edit", async () => {
    renderForm();
    await userEvent.type(field(text.custom.name), "Sharma off-white");
    await addBlue();

    await save();

    expect(errorSaidFor(mlBox())).toContain(text.custom.incomplete);
    expect(field(text.custom.name).getAttribute("aria-invalid")).toBeNull();
    expect(field(text.custom.findColorant).getAttribute("aria-invalid")).toBeNull();
    await userEvent.type(mlBox(), "5");
    expect(mlBox().getAttribute("aria-invalid")).toBeNull();
    await userEvent.clear(mlBox());
    expect(mlBox().getAttribute("aria-invalid")).toBeNull();
  });
});
