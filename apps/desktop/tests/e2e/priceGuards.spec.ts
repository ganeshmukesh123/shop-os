import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../src/renderer/features/billing/BillLineRow/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillActions/constants";
import { LINE_GUARD_BADGE_TEST_IDS } from "../../src/renderer/features/billing/LineGuardBadge/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { ACCESS_IDS } from "../../src/renderer/features/control/constants";
import { APPROVAL_PROMPT_TEST_IDS } from "../../src/renderer/features/control/ApprovalPrompt/constants";
import { USERS_TEST_IDS } from "../../src/renderer/features/control/Users/constants";
import { SETTINGS_SCREEN_TEST_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { addItem, launch } from "./launch";

function seedPaintBatches(dataDir: string): void {
  const dbPath = path.join(dataDir, "shopos.sqlite");
  const script = `
    const Database = require("better-sqlite3");
    const crypto = require("node:crypto");
    const db = new Database(process.argv[1]);
    const ctx = db.prepare("SELECT business_id, shop_id FROM shop_profile LIMIT 1").get();
    const paint = db.prepare("SELECT id FROM item_variant WHERE display_name = 'Paint 1 L' LIMIT 1").get();
    const now = Date.now();
    // Older batch: MRP ₹450, landed cost ₹300
    db.prepare(
      "INSERT INTO item_batch (id, business_id, shop_id, created_at, updated_at, variant_id, batch_code, mrp_paise, mrp_pack_qty_milli, landed_cost_paise, received_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1000, ?, ?)"
    ).run(crypto.randomUUID(), ctx.business_id, ctx.shop_id, now, now, paint.id, "OLD-450", 45000, 30000, now - 86400000);
    // Newer batch: MRP ₹480, landed cost ₹310
    db.prepare(
      "INSERT INTO item_batch (id, business_id, shop_id, created_at, updated_at, variant_id, batch_code, mrp_paise, mrp_pack_qty_milli, landed_cost_paise, received_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1000, ?, ?)"
    ).run(crypto.randomUUID(), ctx.business_id, ctx.shop_id, now, now, paint.id, "NEW-480", 48000, 31000, now - 1000);
    db.close();
  `;
  execFileSync(process.execPath, ["-e", script, dbPath], { stdio: "inherit" });
}

/**
 * Feature 003 Quickstart 2 (T036):
 * 1. Above MRP ₹460 > ₹450 -> blocked with "Above MRP ₹450.00"; Ctrl+B switches to newer ₹480 batch.
 * 2. Below cost ₹290 < ₹300 -> approval requested; owner approves -> saves with approval_id on bill_line.
 * 3. Reject below-cost approval -> price reverts to ₹400.00.
 * 4. Item with no cost -> "Cost unknown" badge, saves with no approval asked.
 */
test("price guards: Above MRP block, Ctrl+B batch switch, below-cost approve & reject revert, cost unknown", async () => {
  const { app, page, dataDir } = await launch();
  try {
    await addItem(page, { name: "Paint 1 L", price: "400", qty: "20" });
    await addItem(page, { name: "Sandpaper Sheet", price: "20", qty: "50" });
    seedPaintBatches(dataDir);

    // Create Counter Staff so below-cost requires Owner PIN approval
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.usersTab).click();
    await page.getByTestId(USERS_TEST_IDS.addButton).click();
    await page.getByTestId(USERS_TEST_IDS.nameInput).fill("Counter Staff");
    await page.getByTestId(USERS_TEST_IDS.roleSelect).click();
    await page.getByRole("option", { name: "Counter" }).click();
    await page.getByTestId(USERS_TEST_IDS.pinInput).fill("2345");
    await page.getByTestId(USERS_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(USERS_TEST_IDS.userRow)).toHaveCount(2);

    // Switch to Counter Staff
    await page.getByTestId(ACCESS_IDS.lock).click();
    await page.getByTestId(ACCESS_IDS.tile).filter({ hasText: "Counter Staff" }).click();
    await page.getByTestId(ACCESS_IDS.pin).fill("2345");
    await page.getByTestId(ACCESS_IDS.submit).click();
    await expect(page.getByTestId(SIDE_MENU_TEST_IDS.nav)).toBeVisible();

    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^New bill$/ })
      .click();

    const searchInput = page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput);

    // 1. Paint 1 L picks older batch (OLD-450, MRP ₹450); ₹460 is blocked with "Above MRP ₹450.00"
    await searchInput.fill("Paint 1");
    await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId(LINE_GUARD_BADGE_TEST_IDS.batchButton)).toContainText("OLD-450");

    const rateInput = page.getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput).first();
    await rateInput.fill("460");
    await expect(page.getByTestId(LINE_GUARD_BADGE_TEST_IDS.aboveMrpBadge)).toContainText(
      "Above MRP ₹450.00",
    );
    await expect(page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton)).toBeDisabled();

    // Ctrl+B switches to newer batch (NEW-480, MRP ₹480) -> clears Above MRP block!
    await page.keyboard.press("Control+b");
    await expect(page.getByTestId(LINE_GUARD_BADGE_TEST_IDS.batchButton)).toContainText("NEW-480");
    await expect(page.getByTestId(LINE_GUARD_BADGE_TEST_IDS.aboveMrpBadge)).toBeHidden();
    await expect(page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton)).toBeEnabled();

    // Switch back to older batch (OLD-450, cost ₹300) and sell at ₹290 -> below cost
    await page.keyboard.press("Control+b");
    await rateInput.fill("290");
    await expect(page.getByTestId(LINE_GUARD_BADGE_TEST_IDS.belowCostBadge)).toContainText(
      "Below cost",
    );

    // 2. Reject first -> price reverts back to ₹400.00!
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(APPROVAL_PROMPT_TEST_IDS.dialog)).toBeVisible();
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.pinInput).fill("1256");
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.reasonInput).fill("Too low");
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.rejectButton).click();
    await expect(page.getByTestId(APPROVAL_PROMPT_TEST_IDS.dialog)).toBeHidden();
    await expect(rateInput).toHaveValue("400.00");

    // 3. Sell at ₹290 again -> Owner PIN approves -> bill saves with approval_id on bill_line
    await rateInput.fill("290");
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(APPROVAL_PROMPT_TEST_IDS.dialog)).toBeVisible();
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.pinInput).fill("1256");
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.approveButton).click();
    await expect(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton)).toBeVisible();

    // 4. Item with no cost -> "Cost unknown" badge, saves with no approval asked
    await page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton).click();
    await searchInput.fill("Sandpaper");
    await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId(LINE_GUARD_BADGE_TEST_IDS.costUnknownBadge)).toContainText(
      "Cost unknown",
    );
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton)).toBeVisible();
  } finally {
    await app.close();
  }

  // Verify approval_id stored on bill_line in SQLite
  const approvedLines = execFileSync(
    "sqlite3",
    [
      path.join(dataDir, "shopos.sqlite"),
      "select count(*) from bill_line where approval_id is not null;",
    ],
    { encoding: "utf8" },
  ).trim();
  expect(Number(approvedLines)).toBe(1);
});
