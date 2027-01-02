import { expect, test } from "@playwright/test";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillActions/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { PARTY_FORM_TEST_IDS } from "../../src/renderer/features/khata/PartyForm/constants";
import { PARTY_LIST_TEST_IDS } from "../../src/renderer/features/khata/PartyList/constants";
import { AGEING_CARD_TEST_IDS } from "../../src/renderer/features/khata/PartyPage/AgeingCard/constants";
import { PARTY_PAGE_TEST_IDS } from "../../src/renderer/features/khata/PartyPage/constants";
import { RECEIVE_PAYMENT_TEST_IDS } from "../../src/renderer/features/khata/ReceivePayment/constants";
import { SETTINGS_SCREEN_TEST_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { addItem, launch } from "./launch";

/**
 * Feature 004 Quickstart 2 (T033):
 * Credit bills ₹3,000, ₹5,000, ₹2,000; receive ₹6,000 cash oldest-first with receipt RC1/.../00001
 * and WhatsApp share link; ₹1,000 UPI + duplicate reference refusal; ₹500 selected bill;
 * ₹10,000 advance auto-settling next credit bill; all-parties ageing view.
 */
test("ageing, oldest-first & selected-bill payments, duplicate UPI refusal, advance auto-settle, and receipt share", async () => {
  const { app, page } = await launch();
  try {
    // 1. Add item priced at ₹1,000 so quantities 3, 5, 2 produce ₹3,000, ₹5,000, ₹2,000 bills.
    await addItem(page, { name: "Apex Ultima 10L", price: "1000", qty: "100" });

    // 2. Create Sharma Builders with phone and ₹50,000 limit.
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
    await page.getByTestId(PARTY_LIST_TEST_IDS.addButton).click();
    await page.getByTestId(PARTY_FORM_TEST_IDS.nameInput).fill("Sharma Builders");
    await page.getByTestId(PARTY_FORM_TEST_IDS.primaryPhoneInput).fill("98765 43210");
    await page.getByTestId(PARTY_FORM_TEST_IDS.creditLimitInput).fill("50000");
    await page.getByTestId(PARTY_FORM_TEST_IDS.creditDaysInput).fill("30");
    await page.getByTestId(PARTY_FORM_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(PARTY_FORM_TEST_IDS.dialog)).toBeHidden();

    const createCreditBill = async (qty: string) => {
      await page
        .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
        .filter({ hasText: /^New bill$/ })
        .click();
      await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("Apex Ultima");
      await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first().click();
      await page.getByRole("textbox", { name: /qty/i }).fill(qty);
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
      await expect(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton)).toBeVisible();
      await page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton).click();
    };

    // 3. Create 3 credit bills: ₹3,000, ₹5,000, ₹2,000.
    await createCreditBill("3");
    await createCreditBill("5");
    await createCreditBill("2");

    // 4. Open Sharma Builders party page and verify ageing total ₹10,000 across 3 open bills.
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
    await page.getByRole("button", { name: "Sharma Builders" }).click();
    await expect(page.getByTestId(AGEING_CARD_TEST_IDS.totalOpen)).toHaveText("₹10,000.00");
    await expect(page.getByTestId(AGEING_CARD_TEST_IDS.billRow)).toHaveCount(3);

    // 5. Receive ₹6,000 cash oldest-first -> receipt RC1/.../00001 + share link.
    await page.getByTestId(PARTY_PAGE_TEST_IDS.receivePaymentButton).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.amountInput).fill("6000");
    await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.previewRow)).toHaveCount(2);
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.receiptBanner)).toContainText("RC1/");
    await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.receiptBanner)).toContainText("/00001");
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.shareReceiptButton).click();
    await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.shareResultBox)).toContainText(
      "https://wa.me/919876543210?text=",
    );
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.doneButton).click();
    await expect(page.getByTestId(AGEING_CARD_TEST_IDS.totalOpen)).toHaveText("₹4,000.00");
    await expect(page.getByTestId(AGEING_CARD_TEST_IDS.billRow)).toHaveCount(2);

    // 6. Receive ₹1,000 UPI with ref UTR-E2E-101, then verify duplicate ref is rejected.
    await page.getByTestId(PARTY_PAGE_TEST_IDS.receivePaymentButton).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.modeSelect).click();
    await page.getByRole("option", { name: "UPI" }).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.amountInput).fill("1000");
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.referenceInput).fill("UTR-E2E-101");
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.receiptBanner)).toContainText("/00002");
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.doneButton).click();

    await page.getByTestId(PARTY_PAGE_TEST_IDS.receivePaymentButton).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.modeSelect).click();
    await page.getByRole("option", { name: "UPI" }).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.amountInput).fill("500");
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.referenceInput).fill("UTR-E2E-101");
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.errorMessage)).toContainText(
      "already been used",
    );
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.cancelButton).click();

    // 7. Receive ₹500 cash selecting the second open bill (₹2,000) explicitly.
    await page.getByTestId(PARTY_PAGE_TEST_IDS.receivePaymentButton).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.billCheckbox).nth(1).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.amountInput).fill("500");
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.receiptBanner)).toContainText("/00003");
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.doneButton).click();
    await expect(page.getByTestId(AGEING_CARD_TEST_IDS.totalOpen)).toHaveText("₹2,500.00");

    // 8. Receive ₹10,000 cash -> creates ₹7,500 advance.
    await page.getByTestId(PARTY_PAGE_TEST_IDS.receivePaymentButton).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.amountInput).fill("10000");
    await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.previewAdvance)).toContainText(
      "₹7,500.00",
    );
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.saveButton).click();
    await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.doneButton).click();
    await expect(page.getByTestId(PARTY_PAGE_TEST_IDS.balanceText)).toContainText(
      "advance ₹7,500.00",
    );

    // 9. Save ₹9,000 credit bill -> ₹7,500 advance auto-settles it, leaving ₹1,500 open.
    await createCreditBill("9");
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();

    // 10. Switch to All-Parties Ageing view and confirm ₹1,500 open in 0-30 bucket and totals.
    await page.getByTestId(PARTY_LIST_TEST_IDS.viewAgeingButton).click();
    await expect(page.getByTestId(PARTY_LIST_TEST_IDS.ageingTable)).toContainText(
      "Sharma Builders",
    );
    await expect(page.getByTestId(PARTY_LIST_TEST_IDS.ageingTotals)).toContainText("₹1,500.00");
  } finally {
    await app.close();
  }
});
