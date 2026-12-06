import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FamiliesAddVariantsInput, IFamilyDetail, IVariant } from "@shopos/core";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { AddVariantsForm } from "./AddVariantsForm";
import { buildVariant } from "../../../../../tests/helpers/variantFixtures";

/**
 * Spec 002 T099 (OD-10): Add variants on an existing family. The values it has are prefilled; only
 * combinations it does not have are shown; the chosen ones are saved with families.addVariants.
 */
function detailOf(axisKeys: string[], variants: IVariant[]): IFamilyDetail {
  return {
    family: {
      id: "family-pipe",
      name: "PVC Pipe",
      kind: "general",
      categoryId: null,
      brandId: null,
      spec: {},
      axisKeys,
    },
    variants,
    conversions: [],
    barcodes: [],
    searchNames: [],
  };
}

const PIPES = [
  buildVariant({
    id: "pipe-half",
    displayName: "0.5 in",
    axes: { size: "0.5 in" },
    axisSignature: "size=0.5 in",
  }),
  buildVariant(),
];

function renderForm(detail: IFamilyDetail) {
  const onSaved = vi.fn();
  const fake = installFakeShopos({
    "families.get": () => detail,
    "families.previewVariants": (input) => ({
      combinations: (input.axisValues.size ?? []).map((size) => ({
        axes: { size },
        axisSignature: `size=${size}`,
        displayName: size,
      })),
    }),
    "families.addVariants": (input) => ({
      variants: input.variants.map((variant) => buildVariant({ axes: variant.axes })),
    }),
  });
  renderWithTheme(<AddVariantsForm familyId="family-pipe" onClose={vi.fn()} onSaved={onSaved} />);
  return { fake, onSaved };
}

const valuesBox = () =>
  screen.findByRole("textbox", { name: "Values for Size, separated by commas" });

describe("AddVariantsForm (spec 002 T099)", () => {
  it("shows only the new combination and saves it with families.addVariants", async () => {
    const { fake, onSaved } = renderForm(detailOf(["size"], PIPES));
    const text = uiText.family;

    expect(await valuesBox()).toHaveProperty("value", "0.5 in, 1 in");
    await userEvent.type(await valuesBox(), ", 2 in");
    await userEvent.click(screen.getByRole("button", { name: text.preview }));
    await userEvent.type(await screen.findByRole("textbox", { name: "Price (₹) for 2 in" }), "150");
    await userEvent.click(screen.getByRole("button", { name: text.addVariants.save }));

    expect(screen.queryByRole("textbox", { name: "Price (₹) for 1 in" })).toBeNull();
    const sent = fake.calls.find((call) => call.commandName === "families.addVariants")!
      .input as FamiliesAddVariantsInput;
    expect(sent).toMatchObject({
      familyId: "family-pipe",
      variants: [
        { axes: { size: "2 in" }, baseUom: "pcs", sellingPricePaise: 15_000, openingQtyMilli: 0 },
      ],
    });
    expect(sent.variants).toHaveLength(1);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("says so when every combination already exists, and sends nothing", async () => {
    const { fake } = renderForm(detailOf(["size"], PIPES));

    await valuesBox();
    await userEvent.click(screen.getByRole("button", { name: uiText.family.preview }));

    expect(await screen.findByText(uiText.family.addVariants.noneNew)).toBeTruthy();
    expect(fake.calls.some((call) => call.commandName === "families.addVariants")).toBe(false);
  });

  it("says a family with no attributes has no other variants to add", async () => {
    renderForm(detailOf([], [buildVariant({ axes: {}, axisSignature: "" })]));

    expect(await screen.findByText(uiText.family.addVariants.noAttributes)).toBeTruthy();
  });
  it("shows each attribute's name above its field, even when the field is filled", async () => {
    renderForm(detailOf(["size"], PIPES));

    const label = await screen.findByText("Values for Size, separated by commas");

    expect(label.tagName).toBe("LABEL");
    expect(within(label).getByRole("textbox")).toHaveProperty("value", "0.5 in, 1 in");
  });

  it("drops 'already an item' when the next Preview fails", async () => {
    let isFailing = false;
    installFakeShopos({
      "families.get": () => detailOf(["size"], PIPES),
      "families.previewVariants": (input) => {
        if (isFailing) {
          throw Object.assign(new Error("Size values cannot be empty"), { code: "VALIDATION" });
        }
        return {
          combinations: (input.axisValues.size ?? []).map((size) => ({
            axes: { size },
            axisSignature: `size=${size}`,
            displayName: size,
          })),
        };
      },
    });
    renderWithTheme(<AddVariantsForm familyId="family-pipe" onClose={vi.fn()} onSaved={vi.fn()} />);
    await valuesBox();
    await userEvent.click(screen.getByRole("button", { name: uiText.family.preview }));
    await screen.findByText(uiText.family.addVariants.noneNew);
    isFailing = true;

    await userEvent.click(screen.getByRole("button", { name: uiText.family.preview }));

    expect(await screen.findByText("Size values cannot be empty")).toBeTruthy();
    expect(screen.queryByText(uiText.family.addVariants.noneNew)).toBeNull();
  });
});

describe("AddVariantsForm marks the box that is wrong (issue 269)", () => {
  it("marks the price of a new combination that has none, and clears it when typed", async () => {
    renderForm(detailOf(["size"], PIPES));
    await userEvent.type(await valuesBox(), ", 2 in");
    await userEvent.click(screen.getByRole("button", { name: uiText.family.preview }));
    const priceBox = await screen.findByRole("textbox", { name: "Price (₹) for 2 in" });
    expect(priceBox.getAttribute("aria-invalid")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: uiText.family.addVariants.save }));

    expect(errorSaidFor(priceBox)).toContain(uiText.family.priceInvalid);
    await userEvent.type(priceBox, "150");
    expect(priceBox.getAttribute("aria-invalid")).toBeNull();
  });
});
