import { expect, test } from "@playwright/test";
import { addItem, launch } from "./launch";
import { SIDE_MENU_TEST_IDS as menu } from "../../src/renderer/app/SideMenu/constants";
import { SETTINGS_SCREEN_TEST_IDS as SETTINGS_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { CASH_SESSION_TEST_IDS as CASH_IDS } from "../../src/renderer/features/control/CashSession/constants";
import { DAY_CLOSE_TEST_IDS as DAY_CLOSE_IDS } from "../../src/renderer/features/control/DayClose/constants";

// Quickstart 4 (steps needing 003/004 — pending UPI, khata receipts, refunds — skipped until they merge).
test("quickstart 4: cash drawer open, sales, cash out/in, denomination count variance alert, and day-close summary", async () => {
  const { app, page } = await launch();
  try {
    await addItem(page, { name: "Cement Bag", price: "400", qty: "100" });
    const listRes = await page.evaluate(() =>
      window.shopos["items.list"]({ query: "Cement Bag", limit: 10, offset: 0 }),
    );
    if (!listRes.ok) throw new Error(listRes.message);
    const itemId = listRes.data.items[0]!.id;

    // Open cash drawer with ₹2,000 float.
    await page
      .getByTestId(menu.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_IDS.cashTab).click();
    await page.getByTestId(CASH_IDS.floatInput).fill("2000");
    await page.getByTestId(CASH_IDS.openButton).click();
    await expect(page.getByTestId(CASH_IDS.expectedText)).toContainText("₹2,000.00");

    // Cash sale ₹19,200 (48 x ₹400).
    const billRes = await page.evaluate(
      (id) =>
        window.shopos["bills.save"]({
          clientBillId: crypto.randomUUID(),
          paymentMode: "cash",
          billDiscountPaise: 0,
          lines: [{ itemId: id, quantityMilli: 48_000, ratePaise: 40_000, lineDiscountPaise: 0 }],
        }),
      itemId,
    );
    expect(billRes.ok).toBe(true);

    // Cash out ₹1,000 expense, ₹3,000 drop, and ₹1,250 cash in -> expected ₹18,450.
    await page.getByTestId(CASH_IDS.outAmountInput).fill("1000");
    await page.getByTestId(CASH_IDS.outNoteInput).fill("Shop tea");
    await page.getByTestId(CASH_IDS.outButton).click();

    await page.getByTestId(CASH_IDS.outKindSelect).click();
    await page.getByRole("option", { name: "Bank / owner drop" }).click();
    await page.getByTestId(CASH_IDS.outAmountInput).fill("3000");
    await page.getByTestId(CASH_IDS.outNoteInput).fill("Deposit");
    await page.getByTestId(CASH_IDS.outButton).click();

    await page.getByTestId(CASH_IDS.inAmountInput).fill("1250");
    await page.getByTestId(CASH_IDS.inNoteInput).fill("Misc receipt");
    await page.getByTestId(CASH_IDS.inButton).click();

    await expect(page.getByTestId(CASH_IDS.expectedText)).toContainText("₹18,450.00");

    // Count ₹18,200 (36 x ₹500 + 1 x ₹200) -> variance -₹250, requires reason, raises owner alert.
    await page.getByTestId(CASH_IDS.startCountButton).click();
    const denomInputs = page.getByTestId(CASH_IDS.denomInput);
    await denomInputs.nth(0).fill("36"); // ₹500 x 36 = ₹18,000
    await denomInputs.nth(1).fill("1"); // ₹200 x 1 = ₹200
    await expect(page.getByTestId(CASH_IDS.countedTotalText)).toContainText("₹18,200.00");
    await expect(page.getByTestId(CASH_IDS.varianceText)).toContainText("-₹250.00");

    await page.getByTestId(CASH_IDS.varianceReasonInput).fill("Short change at counter");
    await page.getByTestId(CASH_IDS.closeButton).click();

    // Day-close summary shows counted cash, -₹250 variance, and owner alert.
    await expect(page.getByTestId(DAY_CLOSE_IDS.cashSummaryText)).toContainText("₹18,200.00");
    await expect(page.getByTestId(DAY_CLOSE_IDS.cashSummaryText)).toContainText("-₹250.00");
    await expect(page.getByTestId(DAY_CLOSE_IDS.exceptionsBanner)).toContainText("cash_variance");
  } finally {
    await app.close();
  }
});
