import userEvent from "@testing-library/user-event";
import type { FamiliesCreateInput, IUnit } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { FamilyForm } from "./FamilyForm";
import { FAMILY_HEADER_FIELDS_TEST_IDS } from "./components/FamilyHeaderFields/constants";
import { AXIS_PICKER_TEST_IDS } from "./components/AxisPicker/constants";
import { FAMILY_FORM_TEST_IDS } from "./constants";
import { PREVIEW_ROW_TEST_IDS } from "../VariantPreview/components/PreviewRow/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T090 (OD-5): an HSN per kept variant in the family form. */
const UNITS: IUnit[] = [{ code: "pcs", label: "Pieces", dimension: "count", allowDecimal: false }];

function renderForm() {
  const fake = installFakeShopos({
    "families.previewVariants": () => ({
      combinations: [{ axes: { size: "1 in" }, axisSignature: "size=1 in", displayName: "1 in" }],
    }),
    "items.checkDuplicates": () => ({ candidates: [] }),
    "families.create": (input) => ({
      family: {
        id: "family-1",
        name: input.family.name,
        kind: "general",
        categoryId: null,
        brandId: null,
        spec: {},
        axisKeys: [],
      },
      variants: [],
      duplicates: [],
    }),
  });
  renderWithTheme(
    <FamilyForm categories={[]} brands={[]} units={UNITS} onClose={vi.fn()} onSaved={vi.fn()} />,
  );
  return fake;
}

async function fillWithHsn(hsn: string) {
  await userEvent.type(
    screen.getByTestId(FAMILY_HEADER_FIELDS_TEST_IDS.familyNameInput),
    "PVC Pipe",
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
  await userEvent.type(
    screen.getByTestIdWithRole(PREVIEW_ROW_TEST_IDS.input, {
      role: "textbox",
      name: "HSN for 1 in",
    }),
    hsn,
  );
  await userEvent.click(screen.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton));
}

const createCalls = (fake: ReturnType<typeof renderForm>) =>
  fake.calls.filter((call) => call.commandName === "families.create");

describe("FamilyForm HSN (spec 002 T090)", () => {
  it("sends the HSN typed for a variant", async () => {
    const fake = renderForm();

    await fillWithHsn("3917");

    expect((createCalls(fake)[0]!.input as FamiliesCreateInput).variants[0]).toMatchObject({
      hsnCode: "3917",
    });
  });

  it("refuses an HSN that is not 4, 6 or 8 digits before sending", async () => {
    const fake = renderForm();

    await fillWithHsn("39");

    expect(
      await screen.findByTestIdWithText(
        FAMILY_FORM_TEST_IDS.errorMessage,
        new RegExp(uiText.family.hsnInvalid),
      ),
    ).toBeTruthy();
    expect(createCalls(fake)).toEqual([]);
  });
});
