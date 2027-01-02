import { fireEvent, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { ReceivePaymentDialog, RECEIVE_PAYMENT_TEST_IDS as TEST_IDS } from "./index";

describe("ReceivePaymentDialog (T031)", () => {
  const openBills = [
    {
      id: "entry-1",
      billNo: "C1/26-27/00001",
      businessDate: "2026-04-01",
      openPaise: 300_000,
      ageDays: 45,
      bucket: "d31to60" as const,
    },
    {
      id: "entry-2",
      billNo: "C1/26-27/00002",
      businessDate: "2026-04-20",
      openPaise: 500_000,
      ageDays: 26,
      bucket: "d0to30" as const,
    },
  ];

  it("shows live oldest-first allocation preview, saves payment, and allows receipt share", async () => {
    installFakeShopos({
      "payments.receive": () => ({
        payment: {
          id: "pay-1",
          clientPaymentId: "c-1",
          direction: "in",
          partyId: "party-1",
          partyName: "Sharma Builders",
          mode: "cash",
          amountPaise: 600_000,
          reference: null,
          chequeNo: null,
          chequeBank: null,
          chequeDate: null,
          receiptNo: "RC1/26-27/00001",
          businessDate: "2026-05-16",
          receivedAt: Date.now(),
          isReversed: false,
        },
        entry: {
          id: "le-1",
          partyId: "party-1",
          entryType: "payment",
          amountPaise: -600_000,
          docType: "payment",
          docId: "pay-1",
          businessDate: "2026-05-16",
          note: null,
          approvalId: null,
          occurredAt: Date.now(),
          runningBalancePaise: 200_000,
        },
        allocations: [],
        advancePaise: 0,
      }),
      "payments.shareReceipt": () => ({
        pdfPath: "/tmp/RC1-26-27-00001.pdf",
        whatsappUrl: "https://wa.me/919876543210?text=Receipt",
      }),
    });

    const onSaved = vi.fn();
    renderWithTheme(
      <ToastProvider>
        <ReceivePaymentDialog
          open
          partyId="party-1"
          partyName="Sharma Builders"
          openBills={openBills}
          onOpenChange={vi.fn()}
          onSaved={onSaved}
        />
      </ToastProvider>,
    );

    fireEvent.change(screen.getByTestId(TEST_IDS.amountInput), { target: { value: "6000" } });
    const previewRows = screen.getAllByTestId(TEST_IDS.previewRow);
    expect(previewRows).toHaveLength(2);
    expect(previewRows[0]!.textContent).toContain("₹3,000.00");
    expect(previewRows[1]!.textContent).toContain("₹3,000.00");

    fireEvent.click(screen.getByTestId(TEST_IDS.saveButton));
    await waitFor(() => {
      expect(screen.getByTestId(TEST_IDS.receiptBanner).textContent).toContain("RC1/26-27/00001");
    });
    expect(onSaved).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId(TEST_IDS.shareReceiptButton));
    await waitFor(() => {
      expect(screen.getByTestId(TEST_IDS.shareResultBox).textContent).toContain(
        "https://wa.me/919876543210",
      );
    });
  });
});
