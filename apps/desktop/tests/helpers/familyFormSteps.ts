import userEvent from "@testing-library/user-event";
import { uiText } from "../../src/renderer/shared/text/strings";
import { FAMILY_HEADER_FIELDS_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/components/FamilyHeaderFields/constants";
import { AXIS_PICKER_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/components/AxisPicker/constants";
import { FAMILY_FORM_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/constants";
import { PREVIEW_ROW_TEST_IDS } from "../../src/renderer/features/items/VariantPreview/components/PreviewRow/constants";
import { screen } from "./testIdQueries";

/** Fills the New family form as "Pipe PVC", Pieces, one size "1 in" at ₹120, then presses Save. */
export async function fillAndSave() {
  await userEvent.type(
    screen.getByTestId(FAMILY_HEADER_FIELDS_TEST_IDS.familyNameInput),
    "Pipe PVC",
  );
  await userEvent.click(
    screen.getByTestIdWithRole(FAMILY_HEADER_FIELDS_TEST_IDS.select, {
      role: "combobox",
      name: uiText.family.unit,
    }),
  );
  await userEvent.click(
    await screen.findByTestIdWithRole(FAMILY_HEADER_FIELDS_TEST_IDS.option, {
      role: "option",
      name: "Pieces",
    }),
  );
  await userEvent.click(
    screen.getByTestIdWithRole(AXIS_PICKER_TEST_IDS.axisCheckbox, {
      role: "checkbox",
      name: /^Size$/,
    }),
  );
  await userEvent.type(screen.getByTestId(AXIS_PICKER_TEST_IDS.valuesInput), "1 in");
  await userEvent.click(screen.getByTestId(FAMILY_FORM_TEST_IDS.showCombinationsButton));
  await userEvent.type(
    await screen.findByTestIdWithRole(PREVIEW_ROW_TEST_IDS.input, {
      role: "textbox",
      name: "Price (₹) for 1 in",
    }),
    "120",
  );
  await userEvent.click(screen.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton));
}
