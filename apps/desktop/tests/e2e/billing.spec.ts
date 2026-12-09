import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { addItem, forceQuit, launch } from "./launch";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { BILL_HEADER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillHeader/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../src/renderer/features/billing/BillLineRow/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { ITEM_ROW_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/constants";
import { ITEM_TILES_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemTiles/constants";
import { RECOVER_DRAFT_DIALOG_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/RecoverDraftDialog/constants";
import { ROUND_OFF_LINE_TEST_IDS } from "../../src/renderer/features/billing/RoundOffLine/constants";

async function addToBill(page: import("@playwright/test").Page, search: string) {
  await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill(search);
  await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
  await page.keyboard.press("Enter");
}

// quickstart.md scenarios 2 to 4 (spec US2)
test("billing: totals, stock, negative stock, draft recovery, exactly-once save", async () => {
  const first = await launch();
  const { dataDir } = first;
  let { app, page } = first;
  try {
    await addItem(page, { name: "Pipe", price: "100", qty: "10" });
    await addItem(page, { name: "Elbow", price: "20", qty: "50" });
    await addItem(page, { name: "Glue", price: "55.50", qty: "2" });
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^New bill/ })
      .click();

    await addToBill(page, "pip");
    await page.keyboard.press("Enter"); // leave quantity, back to search
    await addToBill(page, "elb");
    await page
      .getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)
      .and(page.getByLabel("Qty Elbow"))
      .fill("3");
    await page
      .getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput)
      .and(page.getByLabel("Rate (₹) Elbow"))
      .fill("25");
    await page
      .getByTestId(BILL_LINE_ROW_TEST_IDS.discountInput)
      .and(page.getByLabel("Discount Elbow"))
      .fill("5");
    await addToBill(page, "glu");
    await page
      .getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)
      .and(page.getByLabel("Qty Glue"))
      .fill("5"); // more than the 2 in stock
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.customerNameInput).fill("Ravi");
    // 100 + (75 - 5) + 277.50 = 447.50, rounded to the rupee (on by default): +0.50, so 448.00 (FR-010a)
    await expect(
      page
        .getByTestId(ROUND_OFF_LINE_TEST_IDS.roundOffText)
        .filter({ hasText: "Round off: +₹0.50" }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText)
        .filter({ hasText: "Grand total: ₹448.00" }),
    ).toBeVisible();

    // draft recovery: force-quit before saving, reopen
    await page.waitForTimeout(800);
    await forceQuit(app);
    ({ app, page } = await launch(dataDir));
    await expect(
      page
        .getByTestId(RECOVER_DRAFT_DIALOG_TEST_IDS.titleHeading)
        .filter({ hasText: "Unsaved bill found" }),
    ).toBeVisible();
    await page.getByTestId(RECOVER_DRAFT_DIALOG_TEST_IDS.continueButton).click();
    await expect(
      page
        .getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText)
        .filter({ hasText: "Grand total: ₹448.00" }),
    ).toBeVisible();

    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(
      page
        .getByTestId(BILL_HEADER_TEST_IDS.titleHeading)
        .filter({ hasText: /Bill saved: .*000001/ }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId(BILL_HEADER_TEST_IDS.negativeStockMessage)
        .filter({ hasText: /Stock is now below zero/ }),
    ).toBeVisible(); // negative stock flagged

    // force-quit right after save: the bill exists exactly once
    await forceQuit(app);
    // The test process cannot load the Electron-built better-sqlite3, so read the file with the sqlite3 CLI.
    // The 5 s busy timeout is a backstop; forceQuit already waits for the app to release the file.
    const queryDatabase = (sql: string) =>
      execFileSync("sqlite3", ["-cmd", ".timeout 5000", path.join(dataDir, "shopos.sqlite"), sql])
        .toString()
        .trim();
    expect(queryDatabase("select count(*) from bill")).toBe("1");
    // The screen showed what the bill stores: the cashier collected the saved amount.
    expect(queryDatabase("select subtotal_paise, round_off_paise, total_paise from bill")).toBe(
      "44750|50|44800",
    );
    expect(queryDatabase("select stock_milli from item_variant where display_name='Glue'")).toBe(
      "-3000",
    );

    ({ app, page } = await launch(dataDir));
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Items/ })
      .click();
    await page
      .getByTestId(ITEM_TILES_TEST_IDS.tileButton)
      .filter({ hasText: /^Needs correction/ })
      .click();
    await expect(page.getByTestId(ITEM_ROW_TEST_IDS.row).filter({ hasText: /Glue/ })).toBeVisible();
    expect(fs.existsSync(path.join(dataDir, "shopos.sqlite"))).toBe(true);
  } finally {
    await app.close().catch(() => {});
  }
});
