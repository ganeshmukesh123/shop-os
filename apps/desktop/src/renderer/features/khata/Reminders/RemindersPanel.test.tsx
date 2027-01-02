import { fireEvent, screen, waitFor } from "@testing-library/react";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { RemindersPanel, REMINDERS_TEST_IDS as TEST_IDS } from "./index";

describe("RemindersPanel (T038, T039)", () => {
  it("steps through overdue parties with Send & Next and counts prepared reminders", async () => {
    const openedUrls: string[] = [];
    installFakeShopos({
      "reminders.overdueList": () => ({
        parties: [
          {
            partyId: "p1",
            name: "Sharma Builders",
            phone: "9876543210",
            overduePaise: 300_000,
            oldestBillNo: "C1/26-27/00001",
            oldestBillDate: "2026-04-01",
            maxDaysOverdue: 15,
          },
          {
            partyId: "p2",
            name: "Verma Paints",
            phone: "9123456789",
            overduePaise: 150_000,
            oldestBillNo: "C1/26-27/00002",
            oldestBillDate: "2026-04-05",
            maxDaysOverdue: 11,
          },
        ],
      }),
      "templates.list": () => ({
        templates: [
          {
            id: "t1",
            code: "reminder_hi",
            kind: "reminder",
            language: "hi",
            body: "Namaste {name}, {amount}",
            isActive: true,
          },
        ],
      }),
      "reminders.prepare": ({ partyId }) => ({
        whatsappUrl: `https://wa.me/919876543210?text=Reminder%20${partyId}`,
        log: {
          id: `log-${partyId}`,
          partyId,
          kind: "reminder",
          templateCode: "reminder_hi",
          language: "hi",
          channel: "whatsapp_link",
          phone: "9876543210",
          amountPaise: 300_000,
          preparedAt: Date.now(),
        },
        warnings: [],
      }),
      "whatsapp.open": ({ phone, message }) => {
        openedUrls.push(`${phone}:${message}`);
        return { opened: true, url: `https://wa.me/91${phone}` };
      },
    });

    renderWithTheme(
      <ToastProvider>
        <RemindersPanel />
      </ToastProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByTestId(TEST_IDS.row)).toHaveLength(2);
    });

    fireEvent.click(screen.getByTestId(TEST_IDS.startButton));
    expect(screen.getByTestId(TEST_IDS.stepPartyName).textContent).toBe("Sharma Builders");

    fireEvent.click(screen.getByTestId(TEST_IDS.sendNextButton));
    await waitFor(() => {
      expect(screen.getByTestId(TEST_IDS.stepPartyName).textContent).toBe("Verma Paints");
    });

    fireEvent.click(screen.getByTestId(TEST_IDS.sendNextButton));
    await waitFor(() => {
      expect(screen.getByTestId(TEST_IDS.doneBanner).textContent).toContain("2 / 2");
    });
    expect(openedUrls).toHaveLength(2);
  });
});
