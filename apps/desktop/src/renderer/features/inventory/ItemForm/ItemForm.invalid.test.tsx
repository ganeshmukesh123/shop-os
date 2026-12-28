import userEvent from "@testing-library/user-event";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { ITEM_UNIT_FIELDS_TEST_IDS } from "./components/ItemUnitFields/constants";
import { ITEM_FORM_TEST_IDS } from "./constants";
import { ItemForm } from "./ItemForm";

/** Issue 269: a field the owner must fix is marked, and says why, until it is fixed. */
const nameBox = () => screen.getByTestId(ITEM_FORM_TEST_IDS.itemNameInput);
const priceBox = () => screen.getByTestId(ITEM_FORM_TEST_IDS.sellingPriceInput);
const openingBox = () => screen.getByTestId(ITEM_FORM_TEST_IDS.openingQuantityInput);
const unitBox = () => screen.getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.unitSelect);
const save = () => userEvent.click(screen.getByTestId(ITEM_FORM_TEST_IDS.saveButton));

function renderItemForm(handlers: FakeCommandHandlers = {}) {
  installFakeShopos({ "items.list": () => ({ items: [], total: 0 }), ...handlers });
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

  it("does not mark a previously valid field when it is cleared while another field has an error", async () => {
    renderItemForm();
    await userEvent.type(priceBox(), "120");
    await save();
    expect(errorSaidFor(nameBox())).toContain(uiText.form.nameRequired);
    expect(priceBox().getAttribute("aria-invalid")).toBeNull();

    await userEvent.clear(priceBox());

    expect(priceBox().getAttribute("aria-invalid")).toBeNull();
  });

  it("does not mark fields as validation errors after a server IPC failure", async () => {
    renderItemForm({
      "items.create": () => {
        throw Object.assign(new Error("The disk is full"), { code: "INTERNAL" });
      },
    });
    await userEvent.type(nameBox(), "Pipe 20mm");
    await userEvent.type(priceBox(), "120");

    await save();
    await userEvent.clear(nameBox());

    expect(nameBox().getAttribute("aria-invalid")).toBeNull();
  });

  it("marks the name field on a DUPLICATE_NAME refusal until the name changes", async () => {
    const existing = buildItem({ name: "Pipe 20mm" });
    renderItemForm({
      "items.create": () => {
        throw Object.assign(new Error("Duplicate"), {
          code: "DUPLICATE_NAME",
          details: [existing],
        });
      },
    });
    await userEvent.type(nameBox(), "Pipe 20mm");
    await userEvent.type(priceBox(), "120");

    await save();

    expect(errorSaidFor(nameBox())).toContain(uiText.form.duplicateTitle);
    await userEvent.type(nameBox(), " heavy");
    expect(nameBox().getAttribute("aria-invalid")).toBeNull();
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
    await userEvent.click(await screen.findByTestId(ITEM_UNIT_FIELDS_TEST_IDS.customUnitOption));

    await save();

    const customBox = screen.getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.customUnitNameInput);
    expect(errorSaidFor(customBox)).toContain(uiText.form.unitRequired);
    expect(unitBox().getAttribute("aria-invalid")).toBeNull();
  });
});
