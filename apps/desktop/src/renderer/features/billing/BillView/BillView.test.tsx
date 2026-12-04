import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Bill, BillLine, Item } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { BillView } from "./BillView";

const BILL: Bill = {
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

const PIPE_LINE: BillLine = {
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

const NEGATIVE_ITEM: Item = {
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
  overrides: { bill?: Bill; negativeStockItems?: Item[]; onCancel?: () => void } = {},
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
  screen.getByRole("region", { name: /Notifications/ }).contains(element);

describe("BillView: the saved bill", () => {
  it("shows the number, the date and payment, the customer, the lines and the totals", () => {
    renderBillView();

    expect(screen.getByText("Bill saved: C1/26-27/000001")).toBeTruthy();
    expect(screen.getByText("2026-11-15 15:30 · UPI · Ramesh")).toBeTruthy();
    expect(screen.getByText("Pipe 20mm")).toBeTruthy();
    expect(screen.getByText("Grand total: ₹240.00")).toBeTruthy();
  });

  it("shows each money field of a line in its own cell, and the subtotal by its label", () => {
    renderBillView();

    const pipeRow = screen.getByRole("row", { name: /Pipe 20mm/ });
    const cellTexts = within(pipeRow)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);

    // 2 pcs x ₹120.00 = ₹240.00, no line discount (empty cell).
    expect(cellTexts).toEqual(["2 pcs", "₹120.00", "", "₹240.00"]);
    expect(screen.getByText("Total: ₹240.00")).toBeTruthy();
  });

  it("warns, with the words Negative stock, which items went below zero", () => {
    renderBillView({}, { negativeStockItems: [NEGATIVE_ITEM] });

    expect(screen.getByText("Negative stock")).toBeTruthy();
    expect(screen.getByText(/Pipe 20mm \(-1 pcs\)/)).toBeTruthy();
  });

  it("shows the word Cancelled by the number and a banner with the reason on a cancelled bill", () => {
    renderBillView({}, { bill: { ...BILL, status: "cancelled", cancelReason: "wrong item" } });

    expect(screen.getAllByText("Cancelled")).toHaveLength(2);
    expect(screen.getByText(/This bill was cancelled\. Reason: wrong item\./)).toBeTruthy();
  });

  it("offers Cancel bill only while the bill is posted and the screen can cancel", () => {
    const onCancel = vi.fn();
    renderBillView({}, { onCancel });

    expect(screen.getByRole("button", { name: "Cancel bill" })).toBeTruthy();
  });

  it("offers no Cancel bill on the screen that has just saved the bill", () => {
    renderBillView();

    expect(screen.queryByRole("button", { name: "Cancel bill" })).toBeNull();
  });

  it("calls onNew when New bill is pressed", async () => {
    const { onNew } = renderBillView();

    await userEvent.click(screen.getByRole("button", { name: "New bill" }));

    expect(onNew).toHaveBeenCalledTimes(1);
  });
});

describe("BillView: Print", () => {
  it("disables both actions until the print finishes", async () => {
    let finishPrint = () => {};
    const { callsTo } = renderBillView({
      "bills.print": () =>
        new Promise((resolve) => {
          finishPrint = () => resolve({ printed: true });
        }),
    });
    const print = screen.getByRole<HTMLButtonElement>("button", { name: "Print" });
    const pdf = screen.getByRole<HTMLButtonElement>("button", { name: "Save PDF" });

    await userEvent.click(print);
    expect(print.disabled).toBe(true);
    expect(pdf.disabled).toBe(true);
    await userEvent.click(pdf);
    expect(callsTo("system.pickPdfPath")).toHaveLength(0);

    finishPrint();
    await waitFor(() => expect(pdf.disabled).toBe(false));
    expect(print.disabled).toBe(false);
  });

  it("prints the saved bill as a receipt by default", async () => {
    const { callsTo } = renderBillView({ "bills.print": () => ({ printed: true }) });

    await userEvent.click(screen.getByRole("button", { name: "Print" }));

    await screen.findByRole("button", { name: "Print" });
    expect(callsTo("bills.print")[0]!.input).toEqual({ id: "bill-1", target: "receipt" });
  });

  it("says why printing failed, keeps the bill on screen, and lets the cashier try again", async () => {
    const { callsTo } = renderBillView({
      "bills.print": failure("PRINT_FAILED", "The printer is offline"),
    });

    await userEvent.click(screen.getByRole("button", { name: "Print" }));

    const message = await screen.findByRole("alert");
    expect(message.textContent).toMatch(/^Error The printer is offline/);
    expect(isInsideToastRegion(message)).toBe(false);
    expect(screen.getByText("Bill saved: C1/26-27/000001")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Print" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
    await userEvent.click(screen.getByRole("button", { name: "Print" }));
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
    await userEvent.click(screen.getByRole("button", { name: "Print" }));
    await screen.findByRole("alert");

    await userEvent.click(screen.getByRole("button", { name: "Print" }));

    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("adds that the bill is saved when the failure was not the printer itself", async () => {
    renderBillView({ "bills.print": failure("INTERNAL", "Something broke") });

    await userEvent.click(screen.getByRole("button", { name: "Print" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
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

    await userEvent.click(screen.getByRole("button", { name: "Save PDF" }));

    expect(await screen.findByText(/Done/)).toBeTruthy();
    expect(callsTo("system.pickPdfPath")[0]!.input).toEqual({ defaultName: "C1-26-27-000001.pdf" });
    expect(callsTo("bills.exportPdf")[0]!.input).toEqual({
      id: "bill-1",
      target: "receipt",
      filePath: "/home/shop/bill.pdf",
    });
    expect(screen.getByText(/PDF saved: \/home\/shop\/bill\.pdf/)).toBeTruthy();
  });

  it("does nothing more when the cashier cancels the file dialog", async () => {
    const { callsTo } = renderBillView({ "system.pickPdfPath": () => ({ path: null }) });

    await userEvent.click(screen.getByRole("button", { name: "Save PDF" }));
    await screen.findByRole("button", { name: "Save PDF" });

    expect(callsTo("bills.exportPdf")).toHaveLength(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the reason when the file could not be written, and keeps the bill", async () => {
    renderBillView({
      "system.pickPdfPath": () => ({ path: "/locked/bill.pdf" }),
      "bills.exportPdf": failure("WRITE_FAILED", "The folder is read-only"),
    });

    await userEvent.click(screen.getByRole("button", { name: "Save PDF" }));

    const message = await screen.findByRole("alert");
    expect(message.textContent).toBe("Error The folder is read-only");
    expect(isInsideToastRegion(message)).toBe(false);
    expect(screen.getByText("Bill saved: C1/26-27/000001")).toBeTruthy();
  });
});
