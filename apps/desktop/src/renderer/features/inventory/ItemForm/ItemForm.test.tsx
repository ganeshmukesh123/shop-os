import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../../../shared/components/Toast";
import { ItemForm } from "./ItemForm";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ITEM_FORM_TEST_IDS } from "./constants";
import { ITEM_UNIT_FIELDS_TEST_IDS } from "./components/ItemUnitFields/constants";
import { ITEM_FORM_MESSAGES_TEST_IDS } from "./components/ItemFormMessages/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

function renderItemForm() {
  installFakeShopos({ "items.list": () => ({ items: [], total: 0 }) });
  return renderWithTheme(
    <ToastProvider>
      <ItemForm onClose={() => {}} onDone={() => {}} />
    </ToastProvider>,
  );
}

describe("item form layout", () => {
  it("shows the name, unit, price and opening quantity fields with their labels", () => {
    renderItemForm();

    expect(screen.getByTestId(ITEM_FORM_TEST_IDS.itemNameInput)).toBeTruthy();
    expect(screen.getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.unitSelect)).toBeTruthy();
    expect(screen.getByTestId(ITEM_FORM_TEST_IDS.sellingPriceInput)).toBeTruthy();
    expect(screen.getByTestId(ITEM_FORM_TEST_IDS.openingQuantityInput)).toBeTruthy();
  });

  it("shows the custom unit field beside the unit only when Custom is chosen", async () => {
    renderItemForm();
    expect(screen.queryByTestId(ITEM_UNIT_FIELDS_TEST_IDS.customUnitNameInput)).toBeNull();

    await userEvent.click(screen.getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.unitSelect));
    await userEvent.click(await screen.findByTestId(ITEM_UNIT_FIELDS_TEST_IDS.customUnitOption));

    expect(screen.getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.customUnitNameInput)).toBeTruthy();
  });

  it("says Error with the reason when the form is saved empty", async () => {
    renderItemForm();

    await userEvent.click(screen.getByTestId(ITEM_FORM_TEST_IDS.saveButton));

    const alerts = await screen.findAllByTestIdWithRole(ITEM_FORM_MESSAGES_TEST_IDS.errorMessage, {
      role: "alert",
    });
    expect(alerts[0]?.textContent).toBe("Error Enter the item name");
  });
});
