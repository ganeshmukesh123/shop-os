import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IItemSearchRow, ITintShade } from "@shopos/core";
import { errorSaidFor } from "../../../../../../../tests/helpers/errorSaidFor";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../../../shared/text/strings";
import { CustomShadeForm } from "./CustomShadeForm";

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
  await userEvent.type(screen.getByRole("textbox", { name: text.custom.findColorant }), "blue");
  await userEvent.click(
    await screen.findByRole("button", { name: `${text.custom.addColorant}: Blue` }),
  );
}

async function fillShade() {
  await userEvent.type(screen.getByRole("textbox", { name: text.custom.name }), "Sharma off-white");
  await addBlue();
  await userEvent.type(screen.getByRole("textbox", { name: "ml of Blue" }), "5");
}

const saveCalls = (fake: ReturnType<typeof installFakeShopos>) =>
  fake.calls.filter((fakeCall) => fakeCall.commandName === "tint.customShade.save");

describe("CustomShadeForm (spec 002 T064)", () => {
  it("saves once on a double click and blocks Save and Back until the save ends", async () => {
    const fake = renderForm();
    await fillShade();

    await userEvent.dblClick(screen.getByRole("button", { name: text.custom.save }));

    expect(saveCalls(fake)).toHaveLength(1);
    expect(screen.getByRole("button", { name: text.custom.save }).hasAttribute("disabled")).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: text.custom.cancel }).hasAttribute("disabled")).toBe(
      true,
    );
  });

  it("removes a colorant added by mistake", async () => {
    renderForm();
    await addBlue();

    await userEvent.click(
      screen.getByRole("button", {
        name: text.custom.removeColorant.replace("{colorant}", "Blue"),
      }),
    );

    expect(screen.queryByRole("textbox", { name: "ml of Blue" })).toBeNull();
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

    await userEvent.type(screen.getByRole("textbox", { name: text.custom.findColorant }), "blue");

    expect(await screen.findByText("The items could not be read.")).toBeTruthy();
  });
});

describe("CustomShadeForm says which fields are missing (issue 269)", () => {
  const box = (name: string) => screen.getByRole("textbox", { name });
  const save = () => userEvent.click(screen.getByRole("button", { name: text.custom.save }));

  it("marks the empty name and the colorant search when Save has nothing", async () => {
    renderForm();
    expect(box(text.custom.name).getAttribute("aria-invalid")).toBeNull();

    await save();

    expect(errorSaidFor(box(text.custom.name))).toContain(text.custom.incomplete);
    expect(errorSaidFor(box(text.custom.findColorant))).toContain(text.custom.incomplete);
    expect(box(text.custom.customer).getAttribute("aria-invalid")).toBeNull();
  });

  it("marks a colorant with no amount, and not the name that is filled", async () => {
    renderForm();
    await userEvent.type(box(text.custom.name), "Sharma off-white");
    await addBlue();

    await save();

    expect(errorSaidFor(box("ml of Blue"))).toContain(text.custom.incomplete);
    expect(box(text.custom.name).getAttribute("aria-invalid")).toBeNull();
    expect(box(text.custom.findColorant).getAttribute("aria-invalid")).toBeNull();
    await userEvent.type(box("ml of Blue"), "5");
    expect(box("ml of Blue").getAttribute("aria-invalid")).toBeNull();
  });
});
