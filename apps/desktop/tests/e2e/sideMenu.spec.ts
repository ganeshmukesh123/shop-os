import { expect, test, type Page } from "@playwright/test";
import { BILLS_SCREEN_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/constants";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { launch } from "./launch";

/**
 * Spec 019 US4, quickstart scenario 5 (SC-004): the side menu's state is remembered on this
 * computer. Two launches on one data folder are a restart; local storage lives in that folder.
 */
const menuToggle = (page: Page) => page.getByTestId(SIDE_MENU_TEST_IDS.toggleButton);

test("the side menu opens as it was left, after a restart", async () => {
  const first = await launch();
  await expect(menuToggle(first.page)).toHaveAttribute("aria-label", "Collapse menu");
  await menuToggle(first.page).click();
  await expect(menuToggle(first.page)).toHaveAttribute("aria-label", "Expand menu");
  await first.app.close();

  const second = await launch(first.dataDir);
  await expect(menuToggle(second.page)).toHaveAttribute("aria-label", "Expand menu");
  await second.page
    .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
    .and(second.page.getByRole("button", { name: "Bills", exact: true }))
    .click();
  await expect(second.page.getByTestId(BILLS_SCREEN_TEST_IDS.titleHeading)).toBeVisible();
  await second.page.keyboard.press("ControlOrMeta+b");
  await expect(menuToggle(second.page)).toHaveAttribute("aria-label", "Collapse menu");
  await second.app.close();

  const third = await launch(first.dataDir);
  await expect(menuToggle(third.page)).toHaveAttribute("aria-label", "Collapse menu");
  await third.app.close();
});

test("the menu starts at the window's edge and the app fits the window, with no page scroll", async () => {
  const { app, page } = await launch();
  try {
    const menu = page.getByTestId(SIDE_MENU_TEST_IDS.nav);
    await expect(menu).toBeVisible();
    const fit = await menu.evaluate((navElement) => {
      const rect = navElement.getBoundingClientRect();
      return {
        menuLeft: rect.left,
        menuTop: rect.top,
        menuBottomGap: window.innerHeight - rect.bottom,
        pageOverflow: document.documentElement.scrollHeight - window.innerHeight,
      };
    });
    expect(fit.menuLeft).toBe(0);
    expect(fit.menuTop).toBe(0);
    expect(Math.abs(fit.menuBottomGap)).toBeLessThanOrEqual(1);
    expect(fit.pageOverflow).toBeLessThanOrEqual(1);
  } finally {
    await app.close();
  }
});
