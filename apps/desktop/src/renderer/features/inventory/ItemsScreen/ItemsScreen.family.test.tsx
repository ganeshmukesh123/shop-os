import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { itemListFakes } from "../../../../../tests/helpers/itemListFakes";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { ItemsScreen } from "./ItemsScreen";
import { ITEMS_MORE_MENU_TEST_IDS } from "./components/ItemsMoreMenu/constants";
import { FAMILY_FORM_TEST_IDS } from "../../items/FamilyForm/constants";
import { ITEM_ROW_TEST_IDS } from "./components/ItemList/components/ItemRow/constants";
import { UNITS_DIALOG_TEST_IDS } from "../../items/UnitsDialog/constants";
import { chooseRowAction } from "../../../../../tests/helpers/rowActions";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 US1 wired into the Items screen: New family, and Units on each row. */
const WIRE = buildItem({ id: "wire", name: "Copper Wire", unit: "metre", familyId: "family-wire" });

function renderScreen() {
  installFakeShopos({
    ...itemListFakes([WIRE], true),
    "catalogue.units.list": () => ({ units: [] }),
    "catalogue.categories.list": () => ({ categories: [] }),
    "catalogue.brands.list": () => ({ brands: [] }),
    "families.get": () => ({
      family: {
        id: "family-wire",
        name: "Copper Wire",
        kind: "general",
        categoryId: null,
        brandId: null,
        spec: {},
        axisKeys: [],
      },
      variants: [],
      conversions: [],
      barcodes: [],
      searchNames: [],
    }),
  });
  renderWithTheme(
    <ToastProvider>
      <ItemsScreen />
    </ToastProvider>,
  );
}

describe("ItemsScreen with families (spec 002 US1)", () => {
  it("opens the new-family form from the header's More menu", async () => {
    renderScreen();

    await userEvent.click(await screen.findByTestId(ITEMS_MORE_MENU_TEST_IDS.moreButton));
    await userEvent.click(
      await screen.findByTestIdWithText(ITEMS_MORE_MENU_TEST_IDS.toolItem, uiText.family.open),
    );

    expect(
      await screen.findByTestIdWithRole(FAMILY_FORM_TEST_IDS.dialog, {
        role: "dialog",
        name: uiText.family.addTitle,
      }),
    ).toBeTruthy();
  });

  it("opens an item's other units from its row", async () => {
    renderScreen();
    const row = (await screen.findByTestId(ITEM_ROW_TEST_IDS.nameText)).closest("tr")!;

    await chooseRowAction(row, uiText.family.units.open);

    expect(
      await screen.findByTestIdWithRole(UNITS_DIALOG_TEST_IDS.dialog, {
        role: "dialog",
        name: `${uiText.family.units.title}: Copper Wire`,
      }),
    ).toBeTruthy();
  });
});
