import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillActions/constants";
import { BILL_ROW_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/BillRow/constants";
import { CANCEL_BILL_DIALOG_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/constants";
import { CANCEL_DIALOG_BUTTONS_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/CancelDialogButtons/constants";
import { CANCEL_REASON_FIELD_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/CancelReasonField/constants";
import { ACCESS_IDS } from "../../src/renderer/features/control/constants";
import { APPROVAL_PROMPT_TEST_IDS } from "../../src/renderer/features/control/ApprovalPrompt/constants";
import { USERS_TEST_IDS } from "../../src/renderer/features/control/Users/constants";
import { PARTY_FORM_TEST_IDS } from "../../src/renderer/features/khata/PartyForm/constants";
import { PARTY_LIST_TEST_IDS } from "../../src/renderer/features/khata/PartyList/constants";
import { LEDGER_TABLE_TEST_IDS } from "../../src/renderer/features/khata/PartyPage/LedgerTable/constants";
import { PARTY_PAGE_TEST_IDS } from "../../src/renderer/features/khata/PartyPage/constants";
import { SETTINGS_SCREEN_TEST_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { addItem, grantTransaction, launch } from "./launch";

/**
 * Feature 004 Quickstart 1 (T025):
 * Create contractor with 2 phones, limit ₹50,000, credit days 30; duplicate-phone warning;
 * post ₹45,000 opening adjustment with owner approval; bill ₹2,000 (94% near-limit warning);
 * bill ₹8,000 over limit with owner PIN approval storing approval_id on bill_tender;
 * cancel credit bill and verify 0 balance mismatches.
 */
test("party ledger, duplicate phone warning, near-limit warning, over-credit approval, cancel and verify", async () => {
  const { app, page, dataDir } = await launch();
  grantTransaction(dataDir, "bill.cancel");
  try {
    // 1. Add billable item (₹2,000 per unit).
    await addItem(page, { name: "WeatherCoat 10L", price: "2000", qty: "50" });

    // 2. Create Counter user so Owner can approve Counter's adjustment & over-limit bill.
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

    // 3. Create Sharma Builders with two phones, limit ₹50,000, credit days 30.
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
    await page.getByTestId(PARTY_LIST_TEST_IDS.addButton).click();
    await page.getByTestId(PARTY_FORM_TEST_IDS.nameInput).fill("Sharma Builders");
    await page.getByTestId(PARTY_FORM_TEST_IDS.typeSelect).click();
    await page.getByRole("option", { name: "Contractor" }).click();
    await page.getByTestId(PARTY_FORM_TEST_IDS.primaryPhoneInput).fill("98765 43210");
    await page.getByTestId(PARTY_FORM_TEST_IDS.secondaryPhoneInput).fill("91234 56789");
    await page.getByTestId(PARTY_FORM_TEST_IDS.creditLimitInput).fill("50000");
    await page.getByTestId(PARTY_FORM_TEST_IDS.creditDaysInput).fill("30");
    await page.getByTestId(PARTY_FORM_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(PARTY_FORM_TEST_IDS.dialog)).toBeHidden();

    // 4. Create second party with same phone -> warning "Same phone as Sharma Builders", saved.
    await page.getByTestId(PARTY_LIST_TEST_IDS.addButton).click();
    await page.getByTestId(PARTY_FORM_TEST_IDS.nameInput).fill("Sharma Site");
    await page.getByTestId(PARTY_FORM_TEST_IDS.primaryPhoneInput).fill("98765 43210");
    await page.getByTestId(PARTY_FORM_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(PARTY_LIST_TEST_IDS.warningMessage)).toContainText(
      "Same phone as Sharma Builders",
    );

    // 5. Switch to Counter Staff (PIN 2345) so Owner (PIN 1256) can approve adjustment & over-limit bill.
    await page.getByTestId(ACCESS_IDS.lock).click();
    await page.getByTestId(ACCESS_IDS.tile).filter({ hasText: "Counter Staff" }).click();
    await page.getByTestId(ACCESS_IDS.pin).fill("2345");
    await page.getByTestId(ACCESS_IDS.submit).click();
    await expect(page.getByTestId(SIDE_MENU_TEST_IDS.nav)).toBeVisible();

    // 6. Open Sharma Builders and post ₹45,000 opening adjustment (Owner approves).
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
    await page.getByRole("button", { name: "Sharma Builders" }).click();
    await expect(page.getByTestId(PARTY_PAGE_TEST_IDS.nameHeading)).toHaveText("Sharma Builders");

    await page.getByTestId(LEDGER_TABLE_TEST_IDS.adjustAmountInput).fill("45000");
    await page.getByTestId(LEDGER_TABLE_TEST_IDS.adjustNoteInput).fill("Opening balance");
    await page.getByTestId(LEDGER_TABLE_TEST_IDS.adjustSubmitButton).click();
    await expect(page.getByTestId(APPROVAL_PROMPT_TEST_IDS.dialog)).toBeVisible();
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.pinInput).fill("1256");
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.approveButton).click();
    await expect(page.getByTestId(PARTY_PAGE_TEST_IDS.balanceText)).toContainText(
      "owes ₹45,000.00",
    );

    // 7. Bill ₹2,000 on credit -> 94% near-limit warning -> saves cleanly (balance ₹47,000).
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^New bill$/ })
      .click();
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("WeatherCoat");
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first().click();
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.paymentSelect).click();
    await page
      .getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.paymentOption)
      .filter({ hasText: "Credit (khata)" })
      .click();
    await page
      .getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.partyOption)
      .filter({ hasText: "Sharma Builders" })
      .click();
    await expect(page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.creditStatusMessage)).toContainText(
      "94% of credit limit used",
    );
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton)).toBeVisible();

    // 8. Bill ₹8,000 (qty 4 x ₹2,000) on credit -> over limit -> Owner approves -> saves!
    await page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton).click();
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("WeatherCoat");
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first().click();
    await page.getByRole("textbox", { name: /qty/i }).fill("4");
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.paymentSelect).click();
    await page
      .getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.paymentOption)
      .filter({ hasText: "Credit (khata)" })
      .click();
    await page
      .getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.partyOption)
      .filter({ hasText: "Sharma Builders" })
      .click();
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(APPROVAL_PROMPT_TEST_IDS.dialog)).toBeVisible();
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.pinInput).fill("1256");
    await page.getByTestId(APPROVAL_PROMPT_TEST_IDS.approveButton).click();
    await expect(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton)).toBeVisible();

    // 9. Switch back to Owner, cancel the ₹8,000 credit bill, and verify balance & ledger.verify.
    await page.getByTestId(ACCESS_IDS.lock).click();
    await page.getByTestId(ACCESS_IDS.tile).filter({ hasText: "Test owner" }).click();
    await page.getByTestId(ACCESS_IDS.pin).fill("1256");
    await page.getByTestId(ACCESS_IDS.submit).click();
    await expect(page.getByTestId(SIDE_MENU_TEST_IDS.nav)).toBeVisible();

    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Bills$/ })
      .click();
    await page.getByTestId(BILL_ROW_TEST_IDS.openButton).first().click();
    await page.getByTestId(BILL_ACTIONS_TEST_IDS.cancelBillButton).click();
    await page.getByTestId(CANCEL_REASON_FIELD_TEST_IDS.reasonInput).fill("Order changed");
    await page
      .getByTestId(CANCEL_BILL_DIALOG_TEST_IDS.dialog)
      .getByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.cancelBillButton)
      .click();
    await expect(page.getByTestId(BILL_ACTIONS_TEST_IDS.cancelBillButton)).toBeHidden();

    // Verify via Settings -> Parties & Khata -> Verify balances -> 0 mismatches & balance ₹47,000.
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
    await expect(page.getByTestId(PARTY_LIST_TEST_IDS.table)).toContainText("owes ₹47,000.00");
    await page.getByTestId(PARTY_LIST_TEST_IDS.verifyButton).click();
    await expect(page.getByTestId(PARTY_LIST_TEST_IDS.verifyMessage)).toContainText(
      "All party balances match the ledger",
    );
  } finally {
    await app.close();
  }

  // Confirm the over-limit credit tender stored its approval_id in SQLite.
  const approvedTenderCount = execFileSync(
    "sqlite3",
    [
      path.join(dataDir, "shopos.sqlite"),
      "select count(*) from bill_tender where mode = 'credit' and approval_id is not null;",
    ],
    { encoding: "utf8" },
  ).trim();
  expect(Number(approvedTenderCount)).toBe(1);
});
