import userEvent from "@testing-library/user-event";
import type { FamiliesCreateInput, IUnit } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DIALOG_SCROLL_BODY_TEST_IDS,
} from "../../../shared/components/DialogScrollBody/constants";
import { uiText } from "../../../shared/text/strings";
import { PREVIEW_ROW_TEST_IDS } from "../VariantPreview/components/PreviewRow/constants";
import { AXIS_PICKER_TEST_IDS } from "./components/AxisPicker/constants";
import { DUPLICATE_WARNING_TEST_IDS } from "./components/DuplicateWarning/constants";
import { FAMILY_HEADER_FIELDS_TEST_IDS } from "./components/FamilyHeaderFields/constants";
import { FAMILY_FORM_TEST_IDS } from "./constants";
import { FamilyForm } from "./FamilyForm";

/** Spec 002 T036, quickstart scenario 1: a family of pipes in two sizes, one not stocked. */
const UNITS: IUnit[] = [
  { code: "metre", label: "Metre", dimension: "length", allowDecimal: true },
  { code: "pcs", label: "Pieces", dimension: "count", allowDecimal: false },
];

function renderFamilyForm(overrides: Parameters<typeof installFakeShopos>[0] = {}) {
  const fake = installFakeShopos({
    "families.previewVariants": () => ({
      combinations: [
        { axes: { size: "1 in" }, axisSignature: "size=1 in", displayName: "1 in" },
        { axes: { size: "2 in" }, axisSignature: "size=2 in", displayName: "2 in" },
      ],
    }),
    "families.create": (input) => ({
      family: {
        id: "family-1",
        name: input.family.name,
        kind: "general",
        categoryId: null,
        brandId: null,
        spec: {},
        axisKeys: input.family.axisKeys,
      },
      variants: [],
      duplicates: [],
    }),
    ...overrides,
  });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  renderWithTheme(
    <FamilyForm categories={[]} brands={[]} units={UNITS} onClose={onClose} onSaved={onSaved} />,
  );
  return { fake, onClose, onSaved };
}

describe("FamilyForm (spec 002 T036)", () => {
  it("creates a family from the kept combinations", async () => {
    const { fake, onSaved } = renderFamilyForm();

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
        name: "Size",
      }),
    );
    await userEvent.type(screen.getByTestId(AXIS_PICKER_TEST_IDS.valuesInput), "1 in, 2 in");
    await userEvent.click(screen.getByTestId(FAMILY_FORM_TEST_IDS.showCombinationsButton));
    await userEvent.click(
      await screen.findByTestIdWithRole(PREVIEW_ROW_TEST_IDS.keepCheckbox, {
        role: "checkbox",
        name: "Keep 2 in",
      }),
    );
    await userEvent.type(
      screen.getByTestIdWithRole(PREVIEW_ROW_TEST_IDS.input, {
        role: "textbox",
        name: "Price (₹) for 1 in",
      }),
      "120",
    );
    await userEvent.click(screen.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton));

    const created = fake.calls.find((sent) => sent.commandName === "families.create")!
      .input as FamiliesCreateInput;
    expect(created.variants).toEqual([
      {
        axes: { size: "1 in" },
        baseUom: "pcs",
        allowDecimal: false,
        sellingPricePaise: 12_000,
        openingQtyMilli: 0,
        petroleumClass: null,
        declaredQtyMilli: null,
        declaredUom: null,
        tradeLabel: null,
        sealedPackOnly: false,
        warrantyMonths: null,
        isSerialTracked: false,
        hsnCode: null,
      },
    ]);
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: "family-1" }));
  });

  it("says Error with the reasons when it is saved empty, and sends nothing", async () => {
    const { fake } = renderFamilyForm();

    await userEvent.click(screen.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton));

    const alert = await screen.findByTestId(FAMILY_FORM_TEST_IDS.errorMessage);
    expect(alert.textContent).toContain(uiText.family.errorLabel);
    expect(alert.textContent).toContain(uiText.family.nameRequired);
    expect(fake.calls.filter((sent) => sent.commandName === "families.create")).toEqual([]);
  });

  it("scrolls only its body: the title, errors, duplicate warning, and Save family stay in place", async () => {
    const { onClose } = renderFamilyForm({
      "items.checkDuplicates": () => ({
        candidates: [{ variantId: "dup-1", displayName: "PVC Pipe 1 in", reason: "similar_name" }],
      }),
    });

    expect(screen.getByTestId(FAMILY_FORM_TEST_IDS.dialog).className).toContain(
      DIALOG_FIXED_ENDS_CLASS,
    );
    const body = screen.getByTestId(DIALOG_SCROLL_BODY_TEST_IDS.body);
    expect(body.contains(screen.getByTestId(FAMILY_FORM_TEST_IDS.showCombinationsButton))).toBe(
      true,
    );
    expect(body.contains(screen.getByRole("heading", { name: uiText.family.addTitle }))).toBe(
      false,
    );
    expect(body.contains(screen.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton))).toBe(false);

    await userEvent.click(screen.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton));
    expect(body.contains(await screen.findByTestId(FAMILY_FORM_TEST_IDS.errorMessage))).toBe(false);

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
        name: "Size",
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
        name: "Price (₹) for 2 in",
      }),
      "200",
    );
    await userEvent.click(screen.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton));
    expect(
      body.contains(await screen.findByTestId(DUPLICATE_WARNING_TEST_IDS.saveAnywayButton)),
    ).toBe(false);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });
});
