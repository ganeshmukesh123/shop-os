import userEvent from "@testing-library/user-event";
import type { IUnit } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../../../shared/text/strings";
import { EMPTY_PAINT_FIELDS } from "../../useFamilyForm/paintDraft";
import { PaintFields } from "./PaintFields";
import { PAINT_FIELDS_TEST_IDS } from "./constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

/** Spec 002 T079: the paint, warranty and serial fields of the family form. */
const UNITS: IUnit[] = [{ code: "litre", label: "Litre", dimension: "volume", allowDecimal: true }];
const text = uiText.family.paint;

function renderFields(kind: "general" | "paint") {
  const onChange = vi.fn();
  renderWithTheme(
    <PaintFields kind={kind} paint={EMPTY_PAINT_FIELDS} units={UNITS} onChange={onChange} />,
  );
  return onChange;
}

describe("PaintFields (spec 002 T079)", () => {
  it("shows the paint fields for a paint, marked required", () => {
    renderFields("paint");

    expect(
      screen
        .getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.select, {
          role: "combobox",
          name: `${text.petroleumClass} *`,
        })
        .getAttribute("aria-required"),
    ).toBe("true");
    expect(
      screen
        .getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.textInput, {
          role: "textbox",
          name: `${text.declaredQty} *`,
        })
        .hasAttribute("required"),
    ).toBe(true);
    expect(
      screen
        .getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.select, {
          role: "combobox",
          name: `${text.declaredUom} *`,
        })
        .getAttribute("aria-required"),
    ).toBe("true");
    expect(
      screen
        .getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.textInput, {
          role: "textbox",
          name: text.tradeLabel,
        })
        .hasAttribute("required"),
    ).toBe(false);
    expect(
      screen
        .getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.textInput, {
          role: "textbox",
          name: text.warranty,
        })
        .hasAttribute("required"),
    ).toBe(false);
    expect(
      screen.getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.checkbox, {
        role: "checkbox",
        name: text.sealedPackOnly,
      }),
    ).toBeTruthy();
  });

  it("hides the paint fields for a general item but keeps warranty and serial tracking", () => {
    renderFields("general");

    expect(screen.queryByTestId(PAINT_FIELDS_TEST_IDS.select)).toBeNull();
    expect(screen.getByTestId(PAINT_FIELDS_TEST_IDS.textInput)).toBeTruthy();
    expect(screen.getByTestId(PAINT_FIELDS_TEST_IDS.checkbox)).toBeTruthy();
  });

  it("reports the chosen class, a typed warranty and the serial tick", async () => {
    const onChange = renderFields("paint");

    await userEvent.click(
      screen.getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.select, {
        role: "combobox",
        name: `${text.petroleumClass} *`,
      }),
    );
    await userEvent.click(
      await screen.findByTestIdWithRole(PAINT_FIELDS_TEST_IDS.option, {
        role: "option",
        name: "Class B",
      }),
    );
    await userEvent.type(
      screen.getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.textInput, {
        role: "textbox",
        name: text.warranty,
      }),
      "6",
    );
    await userEvent.click(
      screen.getByTestIdWithRole(PAINT_FIELDS_TEST_IDS.checkbox, {
        role: "checkbox",
        name: text.serialTracked,
      }),
    );

    expect(onChange).toHaveBeenCalledWith({ petroleumClass: "B" });
    expect(onChange).toHaveBeenCalledWith({ warrantyText: "6" });
    expect(onChange).toHaveBeenCalledWith({ isSerialTracked: true });
  });

  it("says what to choose in each dropdown while nothing is chosen", () => {
    renderFields("paint");

    expect(screen.getByTestIdWithText(PAINT_FIELDS_TEST_IDS.select, "Choose class")).toBeTruthy();
    expect(screen.getByTestIdWithText(PAINT_FIELDS_TEST_IDS.select, "Choose unit")).toBeTruthy();
  });
});
