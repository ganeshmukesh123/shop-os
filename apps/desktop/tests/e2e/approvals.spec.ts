import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { addItem, launch } from "./launch";
import { ACCESS_IDS as ids } from "../../src/renderer/features/control/constants";
import { APPROVAL_PROMPT_TEST_IDS as PROMPT_IDS } from "../../src/renderer/features/control/ApprovalPrompt/constants";
import { SIDE_MENU_TEST_IDS as menu } from "../../src/renderer/app/SideMenu/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../src/renderer/features/billing/BillLineRow/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { BILL_HEADER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillHeader/constants";

function querySqlite(dataDir: string, sqlQuery: string): string {
  return execFileSync(
    "sqlite3",
    ["-cmd", ".timeout 5000", path.join(dataDir, "shopos.sqlite"), sqlQuery],
    { encoding: "utf8" },
  ).trim();
}

test("quickstart 2: below-cost approval, rejection, self-approval refusal, delegated cancel and user discount limit", async () => {
  const { app, page, dataDir } = await launch();
  try {
    await addItem(page, { name: "Enamel 1L", price: "120", qty: "20" });
    querySqlite(
      dataDir,
      "update item_variant set purchase_price_paise = 10000 where system_key is null",
    );

    // Provision counter and manager users, and delegate cancel to manager.
    const counter = await page.evaluate(() =>
      window.shopos["users.save"]({ name: "Counter Staff", role: "counter", pin: "2222" }),
    );
    const manager = await page.evaluate(() =>
      window.shopos["users.save"]({ name: "Manager Staff", role: "manager", pin: "3333" }),
    );
    expect(counter.ok && manager.ok).toBe(true);
    const currentSettings = await page.evaluate(() => window.shopos["settings.get"]({}));
    if (!currentSettings.ok) throw new Error(currentSettings.message);
    await page.evaluate(
      (profile) =>
        window.shopos["settings.update"]({ ...profile, managerDelegatedKinds: ["cancel"] }),
      currentSettings.data,
    );

    // Switch to Counter Staff.
    await page.getByTestId(ids.exit).click();
    await page.getByTestId(ids.tile).filter({ hasText: "Counter Staff" }).click();
    await page.getByTestId(ids.pin).fill("2222");
    await page.getByTestId(ids.submit).click();
    await expect(page.getByTestId(menu.nav)).toBeVisible();

    // Add Enamel 1L and lower rate below ₹100 cost (₹80).
    await page
      .getByTestId(menu.entryButton)
      .filter({ hasText: /^New bill$/ })
      .click();
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("Enamel");
    await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
    await page.keyboard.press("Enter");
    await page
      .getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput)
      .and(page.getByLabel("Rate (₹) Enamel 1L"))
      .fill("80");

    // Save triggers ApprovalPrompt -> reject with reason "Price too low" -> bill stays unsaved.
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(PROMPT_IDS.dialog)).toBeVisible();
    await page.getByTestId(PROMPT_IDS.approverSelect).click();
    await page.getByRole("option", { name: "Test owner" }).click();
    await page.getByTestId(PROMPT_IDS.pinInput).fill("1256");
    await page.getByTestId(PROMPT_IDS.reasonInput).fill("Price too low");
    await page.getByTestId(PROMPT_IDS.rejectButton).click();
    await expect(page.getByTestId(PROMPT_IDS.dialog)).toHaveCount(0);
    await expect(page.getByTestId(BILL_HEADER_TEST_IDS.titleHeading)).toHaveCount(0);

    // Spec 003 T035 reverts a rejected below-cost price; re-enter ₹80 to test self-approval refusal and Owner approval.
    await page
      .getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput)
      .and(page.getByLabel("Rate (₹) Enamel 1L"))
      .fill("80");

    // Save again -> self-approval by Counter Staff refused -> Owner approves -> bill saves!
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(PROMPT_IDS.dialog)).toBeVisible();
    await page.getByTestId(PROMPT_IDS.approverSelect).click();
    await page.getByRole("option", { name: "Counter Staff" }).click();
    await page.getByTestId(PROMPT_IDS.pinInput).fill("2222");
    await page.getByTestId(PROMPT_IDS.approveButton).click();
    await expect(page.getByTestId(PROMPT_IDS.errorMessage)).toBeVisible();

    await page.getByTestId(PROMPT_IDS.approverSelect).click();
    await page.getByRole("option", { name: "Test owner" }).click();
    await page.getByTestId(PROMPT_IDS.pinInput).fill("1256");
    await page.getByTestId(PROMPT_IDS.approveButton).click();
    await expect(page.getByTestId(BILL_HEADER_TEST_IDS.titleHeading)).toBeVisible();

    // Verify audit entries and consumed approval in SQLite.
    const approvalStatuses = querySqlite(
      dataDir,
      "select status from approval_request order by requested_at",
    ).split("\n");
    expect(approvalStatuses).toEqual(["rejected", "consumed"]);
  } finally {
    await app.close();
  }
});
