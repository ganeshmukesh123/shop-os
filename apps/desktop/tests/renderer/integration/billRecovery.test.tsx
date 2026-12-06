import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createItemDirectly, freezeShopClock, installRealShopos } from "../../helpers/realShopos";
import { checkLedgerAfterEachTest } from "../../helpers/stockLedger";
import {
  addToBill,
  findErrorAlert,
  PIPE,
  renderShopApp,
  saveWithKeyboard,
  stockOf,
} from "./billingHarness";
import { BILL_LINE_ROW_TEST_IDS } from "../../../src/renderer/features/billing/BillLineRow/constants";
import { BILL_HEADER_TEST_IDS } from "../../../src/renderer/features/billing/BillView/components/BillHeader/constants";
import { RECOVER_DRAFT_DIALOG_TEST_IDS } from "../../../src/renderer/features/billing/NewBillScreen/components/RecoverDraftDialog/constants";
import { BILL_LINES_TABLE_TEST_IDS } from "../../../src/renderer/features/billing/NewBillScreen/components/BillLinesTable/constants";
import { IMPORT_PREVIEW_TEST_IDS } from "../../../src/renderer/features/import/ImportPreview/constants";
import { screen } from "../../helpers/testIdQueries";

/** A test-only trigger that makes the sale movement insert fail, halfway through the save. */
const FAIL_SALE_MOVEMENT = `
  create temp trigger fail_sale_movement before insert on stock_movement
  when new.movement_type = 'sale'
  begin select raise(abort, 'disk I/O error'); end`;

beforeEach(() => {
  freezeShopClock();
});

afterEach(() => {
  vi.useRealTimers();
});

checkLedgerAfterEachTest();

describe("screen to database: failures and recovery (one transaction, EC power cut)", () => {
  it("IT-BIL-08 a save that fails halfway leaves no bill, line, tender or movement, nor a used number", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, PIPE);
    const { sqlite } = realShopos.fixture.testDb;
    sqlite.exec(FAIL_SALE_MOVEMENT);
    renderShopApp();
    await addToBill("pip", "PVC pipe", "2");

    await saveWithKeyboard();

    expect(await findErrorAlert()).toBeTruthy();
    expect(realShopos.countRows("bill")).toBe(0);
    expect(realShopos.countRows("bill_line")).toBe(0);
    expect(realShopos.countRows("bill_tender")).toBe(0);
    expect(realShopos.countRows("stock_movement", "movement_type = 'sale'")).toBe(0);
    expect(await stockOf(realShopos, "PVC pipe")).toBe(10_000);
    expect(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)).toHaveProperty("value", "2");

    sqlite.exec("drop trigger fail_sale_movement");
    await saveWithKeyboard();

    expect(await screen.findByTestId(BILL_HEADER_TEST_IDS.titleHeading)).toBeTruthy();
  });

  it("IT-BIL-09 recovers the unsaved bill after the app closes, and the save clears the draft", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, PIPE);
    const firstRun = renderShopApp();
    await addToBill("pip", "PVC pipe", "2");
    await waitFor(() => expect(realShopos.countRows("draft_bill")).toBe(1));

    firstRun.unmount();
    renderShopApp();

    const offer = await screen.findByTestIdWithRole(RECOVER_DRAFT_DIALOG_TEST_IDS.dialog, {
      role: "dialog",
      name: "Unsaved bill found",
    });
    expect(offer.textContent).toContain("1 line: PVC pipe");
    await userEvent.click(screen.getByTestId(RECOVER_DRAFT_DIALOG_TEST_IDS.continueButton));
    expect(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)).toHaveProperty("value", "2");
    await saveWithKeyboard();

    await screen.findByTestId(BILL_HEADER_TEST_IDS.titleHeading);
    expect(realShopos.countRows("draft_bill")).toBe(0);
    expect(await stockOf(realShopos, "PVC pipe")).toBe(8_000);
  });

  it("IT-BIL-09b discarding the unsaved bill starts empty and is not offered again", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, PIPE);
    const firstRun = renderShopApp();
    await addToBill("pip", "PVC pipe", "2");
    await waitFor(() => expect(realShopos.countRows("draft_bill")).toBe(1));

    firstRun.unmount();
    const secondRun = renderShopApp();
    await screen.findByTestIdWithRole(RECOVER_DRAFT_DIALOG_TEST_IDS.dialog, {
      role: "dialog",
      name: "Unsaved bill found",
    });
    await userEvent.click(screen.getByTestId(RECOVER_DRAFT_DIALOG_TEST_IDS.discardButton));
    expect(
      screen.getByTestIdWithText(
        BILL_LINES_TABLE_TEST_IDS.emptyText,
        "Search for an item above to start the bill.",
      ),
    ).toBeTruthy();
    // Wait for what the next start will read, not for how the discarded draft is stored.
    await waitFor(async () =>
      expect(await realShopos.fixture.handlers["bills.draft.load"]({})).toEqual({
        ok: true,
        data: { payload: null },
      }),
    );

    secondRun.unmount();
    renderShopApp();

    expect(
      await screen.findByTestIdWithText(
        BILL_LINES_TABLE_TEST_IDS.emptyText,
        "Search for an item above to start the bill.",
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBeNull();
  });
});
