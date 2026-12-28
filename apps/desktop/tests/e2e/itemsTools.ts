import type { Page } from "@playwright/test";
import { ITEMS_MORE_MENU_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemsMoreMenu/constants";

/** Opens one of the Items screen's tools (New family, Import, Labels, ...) from its More menu. */
export async function chooseItemsTool(page: Page, tool: string): Promise<void> {
  await page.getByTestId(ITEMS_MORE_MENU_TEST_IDS.moreButton).click();
  await page
    .getByTestId(ITEMS_MORE_MENU_TEST_IDS.toolItem)
    .filter({ hasText: new RegExp(`^${tool}$`) })
    .click();
}
