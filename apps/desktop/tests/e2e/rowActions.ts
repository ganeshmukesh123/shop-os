import type { Locator, Page } from "@playwright/test";

/** Chooses one action from an item row's ⋯ menu: open the menu, then pick the entry by name. */
export async function chooseRowAction(page: Page, row: Locator, action: string): Promise<void> {
  await row.getByRole("button", { name: /^More actions for / }).click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
}
