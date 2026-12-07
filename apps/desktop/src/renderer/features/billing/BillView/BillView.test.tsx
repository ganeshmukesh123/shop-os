import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IBill, IBillLine, IItem } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { BillView } from "./BillView";
import { BILL_HEADER_TEST_IDS } from "./components/BillHeader/constants";
import { BILL_VIEW_LINES_TABLE_TEST_IDS } from "./components/BillLinesTable/constants";
import { BILL_TOTALS_TEST_IDS } from "./components/BillTotals/constants";
import { CANCELLED_BANNER_TEST_IDS } from "./components/CancelledBanner/constants";
import { BILL_ACTIONS_TEST_IDS } from "./components/BillActions/constants";
import { CANCEL_DIALOG_BUTTONS_TEST_IDS } from "../../bills/BillsScreen/components/CancelBillDialog/CancelDialogButtons/constants";
import { BILL_VIEW_TEST_IDS } from "./constants";
import { TOAST_TEST_IDS } from "../../../shared/components/Toast/constants";
import { CLOCK_WARNINGS_TEST_IDS } from "../../../app/ClockWarnings/constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

const BILL: IBill = {
  id: "bill-1",
  number: "C1/26-27/000001",
  seriesCode: "C1",
  seq: 1,
  billDate: "2026-11-15T15:30:00",
  customerName: "Ramesh",
  docTitle: "Estimate",
  paymentMode: "upi",
  linesTotalPaise: 24000,
  billDiscountPaise: 0,
  roundOffPaise: 0,
  grandTotalPaise: 24000,
  status: "posted",
  cancelReason: null,
  cancelledAt: null,
};

const PIPE_LINE: IBillLine = {
  id: "line-1",
  billId: "bill-1",
  lineNo: 1,
  itemId: "item-1",
  itemNameSnapshot: "Pipe 20mm",
  unitSnapshot: "pcs",
  quantityMilli: 2000,
  ratePaise: 12000,
  lineDiscountPaise: 0,
  amountPaise: 24000,
};

const NEGATIVE_ITEM: IItem = {
  id: "item-1",
  name: "Pipe 20mm",
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 12000,
  stockMilli: -1000,
  active: true,
  needsCorrection: true,
};

const failure = (code: string, message: string) => () => {
  throw Object.assign(new Error(message), { code });
};

function renderBillView(
  handlers: FakeCommandHandlers = {},
  overrides: { bill?: IBill; negativeStockItems?: IItem[]; onCancel?: () => void } = {},
) {
  const fake = installFakeShopos(handlers);
  const onNew = vi.fn();
  renderWithTheme(
    <ToastProvider>
      <BillView
        bill={overrides.bill ?? BILL}
        lines={[PIPE_LINE]}
        negativeStockItems={overrides.negativeStockItems ?? []}
        onNew={onNew}
        onCancel={overrides.onCancel}
      />
    </ToastProvider>,
  );
  const callsTo = (commandName: string) =>
    fake.calls.filter((fakeCall) => fakeCall.commandName === commandName);
  return { onNew, callsTo };
}

/** The inline message sits in the bill view; a toast sits in the notifications region instead. */
const isInsideToastRegion = (element: HTMLElement) =>
  screen.getByTestId(TOAST_TEST_IDS.viewport).contains(element);

describe("BillView: the saved bill", () => {
  it("shows the number, the date and payment, the customer, the lines and the totals", () => {
    renderBillView();

    expect(
      screen.getByTestIdWithText(BILL_HEADER_TEST_IDS.titleHeading, "Bill saved: C1/26-27/000001"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        BILL_HEADER_TEST_IDS.detailsText,
        "2026-11-15 15:30 · UPI · Ramesh",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(BILL_VIEW_LINES_TABLE_TEST_IDS.nameCell, "Pipe 20mm"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(BILL_TOTALS_TEST_IDS.grandTotalText, "Grand total: ₹240.00"),
    ).toBeTruthy();
  });

  it("shows each money field of a line in its own cell, and the subtotal by its label", () => {
    renderBillView();

    const pipeRow = screen.getByTestId(BILL_VIEW_LINES_TABLE_TEST_IDS.lineRow);
    const cellTexts = within(pipeRow)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);

    // 2 pcs x ₹120.00 = ₹240.00, no line discount (empty cell).
    expect(cellTexts).toEqual(["2 pcs", "₹120.00", "", "₹240.00"]);
    expect(
      screen.getByTestIdWithText(BILL_TOTALS_TEST_IDS.totalText, "Total: ₹240.00"),
    ).toBeTruthy();
  });

  it("warns, with the words Negative stock, which items went below zero", () => {
    renderBillView({}, { negativeStockItems: [NEGATIVE_ITEM] });

    expect(
      screen.getByTestIdWithText(BILL_HEADER_TEST_IDS.negativeStockMessage, "Negative stock"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(BILL_HEADER_TEST_IDS.negativeStockMessage, /Pipe 20mm \(-1 pcs\)/),
    ).toBeTruthy();
  });

  it("shows the word Cancelled by the number and a banner with the reason on a cancelled bill", () => {
    renderBillView({}, { bill: { ...BILL, status: "cancelled", cancelReason: "wrong item" } });

    expect(screen.getAllByText("Cancelled")).toHaveLength(2);
    expect(
      screen.getByTestIdWithText(
        CANCELLED_BANNER_TEST_IDS.cancelledMessage,
        /This bill was cancelled\. Reason: wrong item\./,
      ),
    ).toBeTruthy();
  });

  it("offers Cancel bill only while the bill is posted and the screen can cancel", () => {
    const onCancel = vi.fn();
    renderBillView({}, { onCancel });

    expect(screen.getByTestId(BILL_ACTIONS_TEST_IDS.cancelBillButton)).toBeTruthy();
  });

  it("offers no Cancel bill on the screen that has just saved the bill", () => {
    renderBillView();

    expect(screen.queryByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.cancelBillButton)).toBeNull();
  });

  it("calls onNew when New bill is pressed", async () => {
    const { onNew } = renderBillView();

    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton));

    expect(onNew).toHaveBeenCalledTimes(1);
  });
});

describe("BillView: Print", () => {
  it("prints the saved bill as a receipt by default", async () => {
    const { callsTo } = renderBillView({ "bills.print": () => ({ printed: true }) });

    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.printButton));

    await screen.findByTestId(BILL_ACTIONS_TEST_IDS.printButton);
    expect(callsTo("bills.print")[0]!.input).toEqual({ id: "bill-1", target: "receipt" });
  });

  it("says why printing failed, keeps the bill on screen, and lets the cashier try again", async () => {
    const { callsTo } = renderBillView({
      "bills.print": failure("PRINT_FAILED", "The printer is offline"),
    });

    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.printButton));

    const message = await screen.findByTestId(BILL_VIEW_TEST_IDS.errorMessage);
    expect(message.textContent).toMatch(/^Error The printer is offline/);
    expect(isInsideToastRegion(message)).toBe(false);
    expect(
      screen.getByTestIdWithText(BILL_HEADER_TEST_IDS.titleHeading, "Bill saved: C1/26-27/000001"),
    ).toBeTruthy();
    expect(
      (screen.getByTestId(BILL_ACTIONS_TEST_IDS.printButton) as HTMLButtonElement).disabled,
    ).toBe(false);
    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.printButton));
    expect(callsTo("bills.print")).toHaveLength(2);
  });

  it("clears the message when the cashier tries again and it works", async () => {
    let attempts = 0;
    renderBillView({
      "bills.print": () => {
        attempts += 1;
        if (attempts === 1)
          throw Object.assign(new Error("The printer is offline"), { code: "PRINT_FAILED" });
        return { printed: true };
      },
    });
    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.printButton));
    await screen.findByTestId(BILL_VIEW_TEST_IDS.errorMessage);

    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.printButton));

    await waitFor(() =>
      expect(screen.queryByTestId(CLOCK_WARNINGS_TEST_IDS.warningMessage)).toBeNull(),
    );
  });

  it("adds that the bill is saved when the failure was not the printer itself", async () => {
    renderBillView({ "bills.print": failure("INTERNAL", "Something broke") });

    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.printButton));

    expect((await screen.findByTestId(BILL_VIEW_TEST_IDS.errorMessage)).textContent).toBe(
      "Error Something broke The bill is saved. You can try again or save a PDF.",
    );
  });
});

describe("BillView: Save PDF", () => {
  it("asks where to save, then exports the bill there and says Done", async () => {
    const { callsTo } = renderBillView({
      "system.pickPdfPath": () => ({ path: "/home/shop/bill.pdf" }),
      "bills.exportPdf": () => ({ filePath: "/home/shop/bill.pdf" }),
    });

    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.savePdfButton));

    // Exact text, not a pattern: a moment after a toast opens, Radix adds a hidden announcer whose
    // single text is "Notification Done PDF saved: ...", and a pattern would match it as well.
    expect(await screen.findByTestIdWithText(TOAST_TEST_IDS.message, "Done")).toBeTruthy();
    expect(callsTo("system.pickPdfPath")[0]!.input).toEqual({ defaultName: "C1-26-27-000001.pdf" });
    expect(callsTo("bills.exportPdf")[0]!.input).toEqual({
      id: "bill-1",
      target: "receipt",
      filePath: "/home/shop/bill.pdf",
    });
    expect(
      screen.getByTestIdWithText(TOAST_TEST_IDS.text, "PDF saved: /home/shop/bill.pdf"),
    ).toBeTruthy();
  });

  it("does nothing more when the cashier cancels the file dialog", async () => {
    const { callsTo } = renderBillView({ "system.pickPdfPath": () => ({ path: null }) });

    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.savePdfButton));
    await screen.findByTestId(BILL_ACTIONS_TEST_IDS.savePdfButton);

    expect(callsTo("bills.exportPdf")).toHaveLength(0);
    expect(screen.queryByTestId(CLOCK_WARNINGS_TEST_IDS.warningMessage)).toBeNull();
  });

  it("shows the reason when the file could not be written, and keeps the bill", async () => {
    renderBillView({
      "system.pickPdfPath": () => ({ path: "/locked/bill.pdf" }),
      "bills.exportPdf": failure("WRITE_FAILED", "The folder is read-only"),
    });

    await userEvent.click(screen.getByTestId(BILL_ACTIONS_TEST_IDS.savePdfButton));

    const message = await screen.findByTestId(BILL_VIEW_TEST_IDS.errorMessage);
    expect(message.textContent).toBe("Error The folder is read-only");
    expect(isInsideToastRegion(message)).toBe(false);
    expect(
      screen.getByTestIdWithText(BILL_HEADER_TEST_IDS.titleHeading, "Bill saved: C1/26-27/000001"),
    ).toBeTruthy();
  });
});
