import path from "node:path";
import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { forceQuit, launch, grantTransaction } from "./launch";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { BILLS_FILTERS_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/BillsFilters/constants";
import { BILLS_SCREEN_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillActions/constants";
import { BILL_HEADER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillHeader/constants";
import { BILL_ROW_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/BillRow/constants";
import { CANCELLED_BANNER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/CancelledBanner/constants";
import { CANCEL_BILL_DIALOG_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/constants";
import { CANCEL_DIALOG_BUTTONS_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/CancelDialogButtons/constants";
import { CANCEL_REASON_FIELD_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/CancelReasonField/constants";

/** Save a bill the way the New bill screen does, through the same command; returns its number. */
async function saveBill(page: Page, customerName: string, quantityMilli: number) {
  return page.evaluate(
    async ({ customer, quantity }) => {
      const itemsResult = await window.shopos["items.list"]({ limit: 10, offset: 0 });
      if (!itemsResult.ok) throw new Error(itemsResult.message);
      const savedResult = await window.shopos["bills.save"]({
        clientBillId: crypto.randomUUID(),
        customerName: customer,
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: itemsResult.data.items[0]!.id,
            quantityMilli: quantity,
            ratePaise: 10_000,
            lineDiscountPaise: 0,
          },
        ],
      });
      if (!savedResult.ok) throw new Error(savedResult.message);
      return savedResult.data.bill.number;
    },
    { customer: customerName, quantity: quantityMilli },
  );
}

const rowFor = (page: Page, text: string) => page.getByRole("row", { name: new RegExp(text) });

// quickstart.md scenario 5 (spec US3): find a bill, open it, cancel it, see stock come back.
test("bills: find by number, customer and date, open, cancel with a reason, stock restored", async () => {
  const { app, page, dataDir } = await launch();
  grantTransaction(dataDir, "bill.cancel");
  try {
    await page.evaluate(async () => {
      const created = await window.shopos["items.create"]({
        name: "Pipe",
        unit: "pcs",
        pricePaise: 10_000,
        openingQtyMilli: 10_000,
      });
      if (!created.ok) throw new Error(created.message);
    });
    // The bills take their business date when saved; capture it first so a date change mid-test
    // still leaves all three inside the From..To range.
    const firstDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
      new Date(),
    );
    await saveBill(page, "Ravi", 2000);
    await saveBill(page, "Meena", 1000);
    const thirdNumber = await saveBill(page, "Ravi Traders", 1000);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Bills/ })
      .click();
    await expect(
      page.getByTestId(BILLS_SCREEN_TEST_IDS.countText).filter({ hasText: "3 bills" }),
    ).toBeVisible();

    // search by number, by customer and by date range
    await page
      .getByTestId(BILLS_FILTERS_TEST_IDS.filterInput)
      .and(page.getByRole("textbox", { name: "Bill number" }))
      .fill("000002");
    await expect(
      page.getByTestId(BILLS_SCREEN_TEST_IDS.countText).filter({ hasText: /^1 bill$/ }),
    ).toBeVisible();
    await expect(rowFor(page, "Meena")).toBeVisible();
    await page
      .getByTestId(BILLS_FILTERS_TEST_IDS.filterInput)
      .and(page.getByRole("textbox", { name: "Bill number" }))
      .fill("");
    await page
      .getByTestId(BILLS_FILTERS_TEST_IDS.filterInput)
      .and(page.getByRole("textbox", { name: "Customer name" }))
      .fill("ravi");
    await expect(
      page.getByTestId(BILLS_SCREEN_TEST_IDS.countText).filter({ hasText: "2 bills" }),
    ).toBeVisible();
    await page
      .getByTestId(BILLS_FILTERS_TEST_IDS.filterInput)
      .and(page.getByRole("textbox", { name: "Customer name" }))
      .fill("");
    await page
      .getByTestId(BILLS_FILTERS_TEST_IDS.filterInput)
      .and(page.getByLabel("From date"))
      .fill("2999-01-01");
    await expect(
      page.getByTestId(BILLS_SCREEN_TEST_IDS.emptyText).filter({ hasText: "No bills match." }),
    ).toBeVisible();
    await page
      .getByTestId(BILLS_FILTERS_TEST_IDS.filterInput)
      .and(page.getByLabel("From date"))
      .fill(firstDay);
    await page
      .getByTestId(BILLS_FILTERS_TEST_IDS.filterInput)
      .and(page.getByLabel("To date"))
      .fill(today);
    await expect(
      page.getByTestId(BILLS_SCREEN_TEST_IDS.countText).filter({ hasText: "3 bills" }),
    ).toBeVisible();

    // open the first bill (number 000001, 2 pcs) and cancel it with a reason
    await page
      .getByTestId(BILL_ROW_TEST_IDS.openButton)
      .filter({ hasText: /000001$/ })
      .click();
    await expect(
      page.getByTestId(BILL_HEADER_TEST_IDS.titleHeading).filter({ hasText: /Bill: .*000001/ }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /edit|delete/i })).toHaveCount(0);
    await page.getByTestId(BILL_ACTIONS_TEST_IDS.cancelBillButton).click();
    await expect(
      page
        .getByTestId(CANCEL_BILL_DIALOG_TEST_IDS.dialog)
        .getByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.cancelBillButton),
    ).toBeDisabled();
    await page.getByTestId(CANCEL_REASON_FIELD_TEST_IDS.reasonInput).fill("Customer changed mind");
    await page
      .getByTestId(CANCEL_BILL_DIALOG_TEST_IDS.dialog)
      .getByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.cancelBillButton)
      .click();
    await expect(
      page
        .getByTestId(CANCELLED_BANNER_TEST_IDS.cancelledMessage)
        .filter({ hasText: /Reason: Customer changed mind\./ }),
    ).toBeVisible();
    await expect(page.getByTestId(BILL_ACTIONS_TEST_IDS.cancelBillButton)).toHaveCount(0);

    // back in the list the bill stays, says Cancelled, and the other two stay Posted
    await page
      .getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton)
      .filter({ hasText: /Back to bills/ })
      .click();
    await expect(rowFor(page, "000001")).toContainText("Cancelled");
    await expect(rowFor(page, "000002")).toContainText("Posted");
    await expect(
      page.getByTestId(BILLS_SCREEN_TEST_IDS.countText).filter({ hasText: "3 bills" }),
    ).toBeVisible();

    // the number is not reused: the next bill is 000004
    expect(await saveBill(page, "Next", 1000)).toMatch(/000004$/);
    expect(thirdNumber).toMatch(/000003$/);

    await forceQuit(app);
    const queryDatabase = (sql: string) =>
      execFileSync("sqlite3", ["-cmd", ".timeout 5000", path.join(dataDir, "shopos.sqlite"), sql])
        .toString()
        .trim();
    // 10 pcs, sold 2 + 1 + 1 + 1, 2 put back by the cancel: 10 - 5 + 2 = 7 pcs
    expect(queryDatabase("select stock_milli from item_variant where display_name='Pipe'")).toBe(
      "7000",
    );
    expect(
      queryDatabase(
        "select movement_type, qty_base_milli from stock_movement where movement_type='sale_cancel'",
      ),
    ).toBe("sale_cancel|2000");
    expect(
      queryDatabase("select status, cancel_reason from bill where bill_no like '%000001'"),
    ).toBe("cancelled|Customer changed mind");
  } finally {
    await app.close().catch(() => {});
  }
});
