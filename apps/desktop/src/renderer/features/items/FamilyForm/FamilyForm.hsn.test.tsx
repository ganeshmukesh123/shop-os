import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FamiliesCreateInput, IUnit } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { FamilyForm } from "./FamilyForm";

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
  await userEvent.type(screen.getByRole("textbox", { name: uiText.family.name }), "PVC Pipe");
  await userEvent.click(screen.getByRole("combobox", { name: uiText.family.unit }));
  await userEvent.click(await screen.findByRole("option", { name: "Pieces" }));
  await userEvent.click(screen.getByRole("checkbox", { name: /^Size$/ }));
  await userEvent.type(
    screen.getByRole("textbox", { name: "Values for Size, separated by commas" }),
    "1 in",
  );
  await userEvent.click(screen.getByRole("button", { name: uiText.family.preview }));
  await userEvent.type(await screen.findByRole("textbox", { name: "Price (₹) for 1 in" }), "120");
  await userEvent.type(screen.getByRole("textbox", { name: "HSN for 1 in" }), hsn);
  await userEvent.click(screen.getByRole("button", { name: uiText.family.save }));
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

    expect(await screen.findByText(new RegExp(uiText.family.hsnInvalid))).toBeTruthy();
    expect(createCalls(fake)).toEqual([]);
  });
});
