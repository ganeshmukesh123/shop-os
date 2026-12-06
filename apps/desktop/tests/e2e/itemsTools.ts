import type { Page } from "@playwright/test";

/** Opens one of the Items screen's tools (New family, Import, Labels, ...) from its More menu. */
export async function chooseItemsTool(page: Page, tool: string): Promise<void> {
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("menuitem", { name: tool, exact: true }).click();
}
