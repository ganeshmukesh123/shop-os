import userEvent from "@testing-library/user-event";
import { SIDE_MENU_TEST_IDS } from "../../../src/renderer/app/SideMenu/constants";
import { ITEMS_SCREEN_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/constants";
import { ITEM_ROW_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/constants";
import { ITEM_FORM_TEST_IDS } from "../../../src/renderer/features/inventory/ItemForm/constants";
import { ITEM_UNIT_FIELDS_TEST_IDS } from "../../../src/renderer/features/inventory/ItemForm/components/ItemUnitFields/constants";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemRowActions/constants";
import { ADJUST_STOCK_DIALOG_TEST_IDS } from "../../../src/renderer/features/inventory/AdjustStockDialog/constants";
import { ITEM_TILES_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemTiles/constants";
import { screen, within } from "../../helpers/testIdQueries";

export const navigation = () => screen.getByTestId(SIDE_MENU_TEST_IDS.nav);

export async function openScreen(screenLabel: "Items" | "New bill" | "Settings") {
  await userEvent.click(
    within(navigation()).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      name: screenLabel,
    }),
  );
  await screen.findByRole("heading", { name: screenLabel });
}

interface INewItem {
  name: string;
  price: string;
  opening?: string;
  unit?: string;
}

/** Fills the Add item form the way the shop owner does, and saves it. */
export async function addItemOnScreen(newItem: INewItem) {
  await userEvent.click(screen.getByTestId(ITEMS_SCREEN_TEST_IDS.addButton));
  await userEvent.type(screen.getByTestId(ITEM_FORM_TEST_IDS.itemNameInput), newItem.name);
  if (newItem.unit) {
    await userEvent.click(screen.getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.unitSelect));
    await userEvent.click(
      await screen.findByTestIdWithRole(ITEM_UNIT_FIELDS_TEST_IDS.unitOption, {
        role: "option",
        name: newItem.unit,
      }),
    );
  }
  await userEvent.type(screen.getByTestId(ITEM_FORM_TEST_IDS.sellingPriceInput), newItem.price);
  if (newItem.opening)
    await userEvent.type(
      screen.getByTestId(ITEM_FORM_TEST_IDS.openingQuantityInput),
      newItem.opening,
    );
  await userEvent.click(screen.getByTestId(ITEM_FORM_TEST_IDS.saveButton));
}

/** The table row of one item, once the real list has loaded it. */
export async function itemRow(itemName: string): Promise<HTMLElement> {
  const nameText = await screen.findByTestIdWithText(ITEM_ROW_TEST_IDS.nameText, itemName);
  return nameText.closest("tr")!;
}

export async function adjustStockOnScreen(itemName: string, mode: "Add" | "Set", quantity: string) {
  await userEvent.click(
    within(await itemRow(itemName)).getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.adjustButton),
  );
  const modeLabel = mode === "Add" ? "Add to stock" : "Set stock to";
  await userEvent.click(screen.getByRole("radio", { name: modeLabel }));
  await userEvent.type(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.quantityInput), quantity);
  await userEvent.type(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.noteInput), "Counted");
  await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));
}

type TileLabel = "All active items" | "Needs correction" | "Families" | "Inactive";

const tileButton = (tileLabel: TileLabel) =>
  screen.getByTestIdWithText(ITEM_TILES_TEST_IDS.tileButton, new RegExp(`^${tileLabel}`));

/** Chooses one of the Items screen's tiles (spec 021 US1). */
export async function chooseTile(tileLabel: TileLabel) {
  await userEvent.click(tileButton(tileLabel));
}

/** The number a tile shows now. */
export const tileCount = (tileLabel: TileLabel) =>
  within(tileButton(tileLabel)).getByTestId(ITEM_TILES_TEST_IDS.countText).textContent;
