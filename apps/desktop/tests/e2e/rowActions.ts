import type { Locator, Page } from "@playwright/test";
import { ITEM_ACTIONS_MENU_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemActionsMenu/constants";

/** Chooses one action from an item row's ⋯ menu: open the menu, then pick the entry by name. */
export async function chooseRowAction(page: Page, row: Locator, action: string): Promise<void> {
  await row.getByTestId(ITEM_ACTIONS_MENU_TEST_IDS.moreButton).click();
  await page
    .getByTestId(ITEM_ACTIONS_MENU_TEST_IDS.menuItem)
    .filter({ hasText: new RegExp(`^${action}$`) })
    .click();
}
