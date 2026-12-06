import userEvent from "@testing-library/user-event";
import type { IFamilyDetail, IVariant } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { buildVariant } from "../../../../../tests/helpers/variantFixtures";
import { ToastProvider } from "../../../shared/components/Toast";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { ItemsScreen } from "./ItemsScreen";
import { ITEMS_SCREEN_TEST_IDS } from "./constants";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "./components/ItemRowActions/constants";
import { ADD_VARIANTS_FORM_TEST_IDS } from "../../items/AddVariantsForm/constants";
import { AXIS_VALUE_FIELDS_TEST_IDS } from "../../items/AddVariantsForm/components/AxisValueFields/constants";
import { VALUES_STEP_TEST_IDS } from "../../items/AddVariantsForm/components/ValuesStep/constants";
import { PREVIEW_ROW_TEST_IDS } from "../../items/VariantPreview/components/PreviewRow/constants";
import { TOAST_TEST_IDS } from "../../../shared/components/Toast/constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T100: a save that returns late closes only the dialog that started it. */
const PIPE = buildItem({ id: "pipe-1in", name: "PVC Pipe", familyId: "family-pipe" });
const ELBOW = buildItem({ id: "elbow-1in", name: "Elbow", familyId: "family-elbow" });

const detailOf = (familyId: string, name: string): IFamilyDetail =>
  ({
    family: { id: familyId, name, kind: "general", categoryId: null, brandId: null, spec: {} },
    variants: [buildVariant({ id: `${familyId}-1in`, familyId })],
    conversions: [],
    barcodes: [],
    searchNames: [],
  }) as unknown as IFamilyDetail;

function renderScreen() {
  let finishSave = () => {};
  installFakeShopos({
    "items.list": () => ({ items: [PIPE, ELBOW], total: 2 }),
    "families.get": (input) =>
      input.id === "family-pipe"
        ? {
            ...detailOf("family-pipe", "PVC Pipe"),
            family: { ...detailOf("family-pipe", "PVC Pipe").family, axisKeys: ["size"] },
          }
        : {
            ...detailOf("family-elbow", "Elbow"),
            family: { ...detailOf("family-elbow", "Elbow").family, axisKeys: ["size"] },
          },
    "families.previewVariants": (input) => ({
      combinations: (input.axisValues.size ?? []).map((size) => ({
        axes: { size },
        axisSignature: `size=${size}`,
        displayName: size,
      })),
    }),
    "families.addVariants": (input) =>
      new Promise<{ variants: IVariant[] }>((resolve) => {
        finishSave = () =>
          resolve({
            variants: input.variants.map((variant) => buildVariant({ axes: variant.axes })),
          });
      }),
  });
  renderWithTheme(
    <ToastProvider>
      <ItemsScreen />
    </ToastProvider>,
  );
  return { finishSave: () => finishSave() };
}

const openAddVariants = async (name: string) => {
  const row = (
    await screen.findByTestIdWithRole(ITEMS_SCREEN_TEST_IDS.nameRowHeader, {
      role: "rowheader",
      name,
    })
  ).closest("tr")!;
  await userEvent.click(
    within(row).getByTestIdWithRole(ITEM_ROW_ACTIONS_TEST_IDS.actionButton, {
      role: "button",
      name: uiText.family.addVariants.open,
    }),
  );
  return screen.findByTestIdWithRole(ADD_VARIANTS_FORM_TEST_IDS.dialog, {
    role: "dialog",
    name: fillText(uiText.family.addVariants.title, { family: name }),
  });
};

describe("ItemsScreen add variants (spec 002 T100)", () => {
  it("keeps Elbow's dialog open when PVC Pipe's save returns after it was opened", async () => {
    const { finishSave } = renderScreen();
    const pipeDialog = await openAddVariants("PVC Pipe");
    const valuesBox = await within(pipeDialog).findByTestId(AXIS_VALUE_FIELDS_TEST_IDS.valuesInput);
    await userEvent.type(valuesBox, ", 2 in");
    await userEvent.click(
      within(pipeDialog).getByTestId(VALUES_STEP_TEST_IDS.showCombinationsButton),
    );
    await userEvent.type(
      await within(pipeDialog).findByTestIdWithRole(PREVIEW_ROW_TEST_IDS.input, {
        role: "textbox",
        name: "Price (₹) for 2 in",
      }),
      "150",
    );
    await userEvent.click(
      within(pipeDialog).getByTestId(ADD_VARIANTS_FORM_TEST_IDS.addVariantsButton),
    );
    await userEvent.click(within(pipeDialog).getByTestId(ADD_VARIANTS_FORM_TEST_IDS.closeButton));
    await openAddVariants("Elbow");

    finishSave();

    expect(
      await screen.findByTestIdWithText(
        TOAST_TEST_IDS.text,
        fillText(uiText.family.addVariants.saved, { count: 1 }),
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithRole(ADD_VARIANTS_FORM_TEST_IDS.dialog, {
        role: "dialog",
        name: fillText(uiText.family.addVariants.title, { family: "Elbow" }),
      }),
    ).toBeTruthy();
  });
});
