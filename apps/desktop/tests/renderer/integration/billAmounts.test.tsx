import userEvent from "@testing-library/user-event";
import { createItemDirectly, freezeShopClock, installRealShopos } from "../../helpers/realShopos";
import { checkLedgerAfterEachTest } from "../../helpers/stockLedger";
import {
  addToBill,
  PIPE,
  readBills,
  renderShopApp,
  saveWithKeyboard,
  stockOf,
} from "./billingHarness";
import { BILL_HEADER_TEST_IDS } from "../../../src/renderer/features/billing/BillView/components/BillHeader/constants";
import { SIDE_MENU_TEST_IDS } from "../../../src/renderer/app/SideMenu/constants";
import { ITEM_ROW_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../../src/renderer/features/billing/BillLineRow/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { ROUND_OFF_LINE_TEST_IDS } from "../../../src/renderer/features/billing/RoundOffLine/constants";
import { screen, within } from "../../helpers/testIdQueries";

const navigation = () => screen.getByTestId(SIDE_MENU_TEST_IDS.nav);

beforeEach(() => {
  freezeShopClock();
});

afterEach(() => {
  vi.useRealTimers();
});

checkLedgerAfterEachTest();

describe("screen to database: amounts and stock on a saved bill (US-2, FR-010a)", () => {
  it("IT-BIL-03 sells 3 when only 1 is in stock, warns, and flags the item for correction", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, { ...PIPE, openingQtyMilli: 1_000 });
    renderShopApp();
    await addToBill("pip", "PVC pipe", "3");

    await saveWithKeyboard();

    const warning = await screen.findByTestIdWithText(
      BILL_HEADER_TEST_IDS.negativeStockMessage,
      /Stock is now below zero for:/,
    );
    expect(warning.textContent).toContain("PVC pipe (-2 pcs)");
    expect(realShopos.countRows("bill")).toBe(1);
    expect(await stockOf(realShopos, "PVC pipe")).toBe(-2_000);
    // The count beside Items is reloaded when the screen changes, so open Items to see it.
    await userEvent.click(
      within(navigation()).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
        role: "button",
        name: "Items",
      }),
    );
    expect(
      await within(navigation()).findByTestIdWithText(
        SIDE_MENU_TEST_IDS.countBadge,
        "1 Needs correction",
      ),
    ).toBeTruthy();
    expect(
      await screen.findByTestIdWithText(
        ITEM_ROW_TEST_IDS.warningText,
        "Needs correction: stock below zero",
      ),
    ).toBeTruthy();
  });

  it("IT-BIL-04 takes a ₹10 line discount and a 10% bill discount: ₹240 becomes ₹207", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, PIPE);
    renderShopApp();
    await addToBill("pip", "PVC pipe", "2");
    await userEvent.type(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.discountInput), "10");
    await userEvent.type(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.billDiscountInput), "10");
    const billDiscountType = screen.getByTestIdWithRole(
      BILL_SUMMARY_PANEL_TEST_IDS.billDiscountModeGroup,
      { role: "radiogroup", name: "Bill discount type" },
    );
    await userEvent.click(
      within(billDiscountType).getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.percentDiscountOption),
    );
    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹207.00",
      ),
    ).toBeTruthy();

    await saveWithKeyboard();

    await screen.findByTestId(BILL_HEADER_TEST_IDS.titleHeading);
    expect(readBills(realShopos)).toMatchObject([
      {
        subtotal_paise: 23_000,
        bill_discount_paise: 2_300,
        round_off_paise: 0,
        total_paise: 20_700,
      },
    ]);
    expect(
      realShopos.countRows("bill_line", "line_discount_paise = 1000 and amount_paise = 23000"),
    ).toBe(1);
  });

  it("IT-BIL-05 rounds 3 × ₹33.20 = ₹99.60 up to ₹100.00 with a +₹0.40 round-off", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, { ...PIPE, name: "Hose clip", pricePaise: 3_320 });
    renderShopApp();
    await addToBill("hos", "Hose clip", "3");
    expect(
      await screen.findByTestIdWithText(ROUND_OFF_LINE_TEST_IDS.roundOffText, "Round off: +₹0.40"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹100.00",
      ),
    ).toBeTruthy();

    await saveWithKeyboard();

    await screen.findByTestId(BILL_HEADER_TEST_IDS.titleHeading);
    expect(readBills(realShopos)).toMatchObject([
      { subtotal_paise: 9_960, round_off_paise: 40, total_paise: 10_000 },
    ]);
  });
});
