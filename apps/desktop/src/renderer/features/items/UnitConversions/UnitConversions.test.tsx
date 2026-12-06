import userEvent from "@testing-library/user-event";
import type { IUnit, VariantsSetConversionsInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { UnitConversions } from "./UnitConversions";
import { CONVERSION_ROW_FIELDS_TEST_IDS } from "./components/ConversionRowFields/constants";
import { UNIT_CONVERSIONS_TEST_IDS } from "./constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T037: a variant's other units, with the live example "1 roll = 90 metre". */
const UNITS: IUnit[] = [
  { code: "box", label: "Box", dimension: "count", allowDecimal: false },
  { code: "metre", label: "Metre", dimension: "length", allowDecimal: true },
  { code: "roll", label: "Roll", dimension: "count", allowDecimal: false },
];

function renderConversions(
  conversions = [{ variantId: "wire", uomCode: "roll", factorMilli: 90_000 }],
) {
  const fake = installFakeShopos({
    "variants.setConversions": (input) => ({
      conversions: input.conversions.map((conversion) => ({
        variantId: input.variantId,
        ...conversion,
      })),
    }),
  });
  renderWithTheme(
    <UnitConversions variantId="wire" baseUnit="metre" units={UNITS} conversions={conversions} />,
  );
  const sentInputs = () =>
    fake.calls
      .filter((sent) => sent.commandName === "variants.setConversions")
      .map((sent) => sent.input as VariantsSetConversionsInput);
  return { sentInputs };
}

describe("UnitConversions (spec 002 T037)", () => {
  it("shows each saved unit with what it holds, and the live example", () => {
    renderConversions();

    expect(
      (screen.getByTestId(CONVERSION_ROW_FIELDS_TEST_IDS.holdsInput) as HTMLInputElement).value,
    ).toBe("90");
    expect(
      screen.getByTestIdWithText(CONVERSION_ROW_FIELDS_TEST_IDS.exampleText, "1 roll = 90 metre"),
    ).toBeTruthy();
  });

  it("updates the example as the quantity is typed, and saves it in thousandths", async () => {
    const { sentInputs } = renderConversions();
    const holds = screen.getByTestId(CONVERSION_ROW_FIELDS_TEST_IDS.holdsInput);

    await userEvent.clear(holds);
    await userEvent.type(holds, "45.5");
    await userEvent.click(screen.getByTestId(UNIT_CONVERSIONS_TEST_IDS.saveUnitsButton));

    expect(
      screen.getByTestIdWithText(CONVERSION_ROW_FIELDS_TEST_IDS.exampleText, "1 roll = 45.5 metre"),
    ).toBeTruthy();
    expect(sentInputs()).toEqual([
      { variantId: "wire", conversions: [{ uomCode: "roll", factorMilli: 45_500 }] },
    ]);
    expect(
      await screen.findByTestIdWithText(
        UNIT_CONVERSIONS_TEST_IDS.savedMessage,
        uiText.family.units.saved,
      ),
    ).toBeTruthy();
  });

  it("never offers the base unit, and refuses a zero quantity without sending", async () => {
    const { sentInputs } = renderConversions();
    const holds = screen.getByTestId(CONVERSION_ROW_FIELDS_TEST_IDS.holdsInput);

    await userEvent.click(screen.getByTestId(CONVERSION_ROW_FIELDS_TEST_IDS.unitSelect));
    const offered = (
      await screen.findAllByTestIdWithRole(CONVERSION_ROW_FIELDS_TEST_IDS.unitOption, {
        role: "option",
      })
    ).map((option) => option.textContent);
    await userEvent.keyboard("{Escape}");
    await userEvent.clear(holds);
    await userEvent.type(holds, "0");
    await userEvent.click(screen.getByTestId(UNIT_CONVERSIONS_TEST_IDS.saveUnitsButton));

    expect(offered).toEqual(["Box", "Roll"]);
    expect(
      (await screen.findByTestId(UNIT_CONVERSIONS_TEST_IDS.errorMessage)).textContent,
    ).toContain("roll");
    expect(sentInputs()).toEqual([]);
  });

  it("removes a unit and saves the list without it", async () => {
    const { sentInputs } = renderConversions();

    await userEvent.click(screen.getByTestId(CONVERSION_ROW_FIELDS_TEST_IDS.removeButton));
    await userEvent.click(screen.getByTestId(UNIT_CONVERSIONS_TEST_IDS.saveUnitsButton));

    expect(sentInputs()).toEqual([{ variantId: "wire", conversions: [] }]);
  });
});
