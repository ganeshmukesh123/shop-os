import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { ItemForm } from "./ItemForm";

/** Issue 269: a field the owner must fix is marked, and says why, until it is fixed. */
const nameBox = () => screen.getByRole("textbox", { name: /Item name/ });
const priceBox = () => screen.getByRole("textbox", { name: /Selling price/ });
const openingBox = () => screen.getByRole("textbox", { name: "Opening quantity" });
const unitBox = () => screen.getByRole("combobox", { name: "Unit" });
const save = () => userEvent.click(screen.getByRole("button", { name: "Save" }));

function renderItemForm() {
  installFakeShopos({ "items.list": () => ({ items: [], total: 0 }) });
  renderWithTheme(
    <ToastProvider>
      <ItemForm onClose={() => {}} onDone={() => {}} />
    </ToastProvider>,
  );
}

describe("ItemForm marks the fields that need fixing (issue 269)", () => {
  it("marks nothing before Save", () => {
    renderItemForm();

    expect(nameBox().getAttribute("aria-invalid")).toBeNull();
    expect(priceBox().getAttribute("aria-invalid")).toBeNull();
  });

  it("marks the empty name and price, points at the messages, and leaves the unit and opening", async () => {
    renderItemForm();

    await save();

    expect(errorSaidFor(nameBox())).toContain(uiText.form.nameRequired);
    expect(errorSaidFor(priceBox())).toContain(uiText.form.priceInvalid);
    expect(unitBox().getAttribute("aria-invalid")).toBeNull();
    expect(openingBox().getAttribute("aria-invalid")).toBeNull();
  });

  it("clears a field's mark as soon as it is fixed, and keeps the other", async () => {
    renderItemForm();
    await save();

    await userEvent.type(nameBox(), "Pipe 20mm");

    expect(nameBox().getAttribute("aria-invalid")).toBeNull();
    expect(priceBox().getAttribute("aria-invalid")).toBe("true");
  });

  it("marks an opening quantity that is not a number", async () => {
    renderItemForm();
    await userEvent.type(openingBox(), "ten");

    await save();

    expect(errorSaidFor(openingBox())).toContain(uiText.form.openingInvalid);
  });

  it("marks the custom unit name when Custom is chosen and left empty", async () => {
    renderItemForm();
    await userEvent.click(unitBox());
    await userEvent.click(await screen.findByRole("option", { name: "Custom…" }));

    await save();

    const customBox = screen.getByRole("textbox", { name: "Custom unit name" });
    expect(errorSaidFor(customBox)).toContain(uiText.form.unitRequired);
    expect(unitBox().getAttribute("aria-invalid")).toBeNull();
  });
});
