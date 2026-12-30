import { expect, test } from "@playwright/test";
import { addItem, launch, grantTransaction } from "./launch";
import { ADJUST_STOCK_DIALOG_TEST_IDS } from "../../src/renderer/features/inventory/AdjustStockDialog/constants";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { ITEMS_SCREEN_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/constants";
import { ITEM_ROW_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/constants";
import { ITEM_LIST_TOOLBAR_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemListToolbar/constants";
import { ITEM_FORM_MESSAGES_TEST_IDS } from "../../src/renderer/features/inventory/ItemForm/components/ItemFormMessages/constants";
import { ITEM_FORM_TEST_IDS } from "../../src/renderer/features/inventory/ItemForm/constants";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemRowActions/constants";
import { ITEM_UNIT_FIELDS_TEST_IDS } from "../../src/renderer/features/inventory/ItemForm/components/ItemUnitFields/constants";
import { chooseRowAction } from "./rowActions";

// quickstart.md scenario 1 (spec US1 scenarios 1 to 6)
test("inventory: add, edit, adjust, search, duplicate and decimal rules", async () => {
  const { app, page, dataDir } = await launch();
  grantTransaction(dataDir, "stock.adjust");
  try {
    const names = [
      "PVC Pipe 1 inch",
      "PVC Pipe 2 inch",
      "Elbow 1 inch",
      "Tape",
      "Nail",
      "Screw",
      "Bolt",
      "Nut",
      "Washer",
      "Clamp",
    ];
    for (const [itemIndex, itemName] of names.entries())
      await addItem(page, { name: itemName, price: `${10 + itemIndex}`, qty: `${5 + itemIndex}` });
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Items/ })
      .click();
    await expect(
      page.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.countText).filter({ hasText: /^10 items$/ }),
    ).toBeVisible();

    // edit price
    await chooseRowAction(
      page,
      page.getByTestId(ITEM_ROW_TEST_IDS.row).filter({ hasText: /Tape/ }),
      "Edit",
    );
    await page.getByTestId(ITEM_FORM_TEST_IDS.sellingPriceInput).fill("99.50");
    await page.getByTestId(ITEM_FORM_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(ITEM_ROW_TEST_IDS.row).filter({ hasText: /Tape/ })).toContainText(
      "99.50",
    );

    // adjust stock with a note
    await page
      .getByTestId(ITEM_ROW_TEST_IDS.row)
      .filter({ hasText: /Nail/ })
      .getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.adjustButton)
      .click();
    await page.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.quantityInput).fill("10");
    await page.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.noteInput).fill("delivery");
    await page.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(ITEM_ROW_TEST_IDS.row).filter({ hasText: /Nail/ })).toContainText(
      "19",
    );

    // partial-name search
    await page.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput).fill("pip");
    await expect(
      page.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.countText).filter({ hasText: /^2 items$/ }),
    ).toBeVisible();
    await page.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput).fill("");

    // duplicate name warning
    await page.getByTestId(ITEMS_SCREEN_TEST_IDS.addButton).click();
    await page.getByTestId(ITEM_FORM_TEST_IDS.itemNameInput).fill("tape");
    await page.getByTestId(ITEM_FORM_TEST_IDS.sellingPriceInput).fill("5");
    await page.getByTestId(ITEM_FORM_TEST_IDS.saveButton).click();
    await expect(
      page
        .getByTestId(ITEM_FORM_MESSAGES_TEST_IDS.duplicateMessage)
        .filter({ hasText: /already exists/ }),
    ).toBeVisible();
    await page.getByTestId(ITEM_FORM_TEST_IDS.cancelButton).click();

    // decimals: pcs rejects 2.5, metre accepts it
    await page.getByTestId(ITEMS_SCREEN_TEST_IDS.addButton).click();
    await page.getByTestId(ITEM_FORM_TEST_IDS.itemNameInput).fill("Wire");
    await page.getByTestId(ITEM_FORM_TEST_IDS.sellingPriceInput).fill("5");
    await page.getByTestId(ITEM_FORM_TEST_IDS.openingQuantityInput).fill("2.5");
    await page.getByTestId(ITEM_FORM_TEST_IDS.saveButton).click();
    await expect(
      page
        .getByTestId(ITEM_FORM_MESSAGES_TEST_IDS.errorMessage)
        .filter({ hasText: /whole numbers only/ }),
    ).toBeVisible();
    await page.getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.unitSelect).click();
    await page
      .getByTestId(ITEM_UNIT_FIELDS_TEST_IDS.unitOption)
      .filter({ hasText: /^metre$/ })
      .click();
    await page.getByTestId(ITEM_FORM_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(ITEM_ROW_TEST_IDS.row).filter({ hasText: /Wire/ })).toContainText(
      "2.5",
    );
  } finally {
    await app.close();
  }
});
