import { screen, within } from "@testing-library/react";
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
import { chooseRowAction } from "../../../../../tests/helpers/rowActions";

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
  const row = (await screen.findByRole("rowheader", { name })).closest("tr")!;
  await chooseRowAction(row, uiText.family.addVariants.open);
  return screen.findByRole("dialog", {
    name: fillText(uiText.family.addVariants.title, { family: name }),
  });
};

describe("ItemsScreen add variants (spec 002 T100)", () => {
  it("keeps Elbow's dialog open when PVC Pipe's save returns after it was opened", async () => {
    const { finishSave } = renderScreen();
    const pipeDialog = await openAddVariants("PVC Pipe");
    const valuesBox = await within(pipeDialog).findByRole("textbox", {
      name: "Values for Size, separated by commas",
    });
    await userEvent.type(valuesBox, ", 2 in");
    await userEvent.click(within(pipeDialog).getByRole("button", { name: uiText.family.preview }));
    await userEvent.type(
      await within(pipeDialog).findByRole("textbox", { name: "Price (₹) for 2 in" }),
      "150",
    );
    await userEvent.click(
      within(pipeDialog).getByRole("button", { name: uiText.family.addVariants.save }),
    );
    await userEvent.click(within(pipeDialog).getByRole("button", { name: uiText.common.close }));
    await openAddVariants("Elbow");

    finishSave();

    expect(
      await screen.findByText(fillText(uiText.family.addVariants.saved, { count: 1 })),
    ).toBeTruthy();
    expect(
      screen.getByRole("dialog", {
        name: fillText(uiText.family.addVariants.title, { family: "Elbow" }),
      }),
    ).toBeTruthy();
  });
});
