import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { PARTY_FORM_TEST_IDS } from "../PartyForm/constants";
import { PARTY_PAGE_TEST_IDS } from "../PartyPage/constants";
import { PartyList } from "./PartyList";
import { PARTY_LIST_TEST_IDS as TEST_IDS } from "./constants";

describe("PartyList & PartyPage (T022, T023)", () => {
  it("lists parties with balances in words, displays creation warnings, and opens PartyPage with ledger", async () => {
    installFakeShopos({
      "parties.search": () => ({
        parties: [
          {
            id: "p1",
            name: "Sharma Builders",
            type: "contractor",
            primaryPhone: "9876543210",
            balancePaise: 500_000,
            creditLimitPaise: 5_000_000,
            creditDays: 30,
            isActive: true,
            isOverdue: false,
          },
          {
            id: "p2",
            name: "Gupta Hardware",
            type: "customer",
            primaryPhone: "9123456789",
            balancePaise: -200_000,
            creditLimitPaise: 1_000_000,
            creditDays: 15,
            isActive: true,
            isOverdue: false,
          },
        ],
      }),
      "parties.create": () => ({
        party: {
          id: "p3",
          type: "customer",
          name: "Site Office",
          address: null,
          area: null,
          pinCode: null,
          gstin: null,
          priceTierId: "t1",
          tierCode: "retail",
          creditLimitPaise: null,
          creditDays: null,
          referredByPartyId: null,
          notes: null,
          isActive: true,
          createdAt: 1,
          updatedAt: 1,
        },
        warnings: [{ code: "SAME_PHONE_AS", message: "Same phone as Sharma Builders" }],
      }),
      "parties.get": () => ({
        party: {
          id: "p1",
          type: "contractor",
          name: "Sharma Builders",
          address: null,
          area: null,
          pinCode: null,
          gstin: null,
          priceTierId: "t1",
          tierCode: "retail",
          creditLimitPaise: 5_000_000,
          creditDays: 30,
          referredByPartyId: null,
          notes: null,
          isActive: true,
          createdAt: 1,
          updatedAt: 1,
        },
        phones: [{ id: "ph1", phone: "9876543210", isPrimary: true }],
        balancePaise: 500_000,
        consent: { transactional: true, marketing: false, records: [] },
        ageing: {
          buckets: { d0to30: 500_000, d31to60: 0, d61to90: 0, over90: 0 },
          totalOpenPaise: 500_000,
          bills: [],
        },
        prices: [],
      }),
      "ledger.ageing": () => ({
        rows: [
          {
            partyId: "p1",
            partyName: "Sharma Builders",
            buckets: { d0to30: 500_000, d31to60: 0, d61to90: 0, over90: 0 },
            totalOpenPaise: 500_000,
            bills: [],
          },
        ],
        totals: { d0to30: 500_000, d31to60: 0, d61to90: 0, over90: 0, totalOpenPaise: 500_000 },
      }),
      "ledger.list": () => ({
        openingPaise: 0,
        entries: [
          {
            id: "e1",
            partyId: "p1",
            entryType: "bill_credit",
            amountPaise: 500_000,
            docType: "bill",
            docId: "b1",
            businessDate: "2027-01-02",
            note: null,
            approvalId: null,
            occurredAt: 1,
            runningBalancePaise: 500_000,
          },
        ],
        closingPaise: 500_000,
      }),
    });

    renderWithTheme(
      <ToastProvider>
        <PartyList />
      </ToastProvider>,
    );

    const rows = await screen.findAllByTestId(TEST_IDS.row);
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toContain("owes ₹5,000.00");
    expect(rows[1]!.textContent).toContain("advance ₹2,000.00");

    // Create party with duplicate phone -> warning banner displayed.
    await userEvent.click(screen.getByTestId(TEST_IDS.addButton));
    await userEvent.type(screen.getByTestId(PARTY_FORM_TEST_IDS.nameInput), "Site Office");
    await userEvent.type(screen.getByTestId(PARTY_FORM_TEST_IDS.primaryPhoneInput), "9876543210");
    await userEvent.click(screen.getByTestId(PARTY_FORM_TEST_IDS.saveButton));

    const warning = await screen.findByTestId(TEST_IDS.warningMessage);
    expect(warning.textContent).toContain("Same phone as Sharma Builders");

    // Open Sharma Builders -> PartyPage shows ledger and balance.
    await userEvent.click(screen.getByRole("button", { name: "Sharma Builders" }));
    expect((await screen.findByTestId(PARTY_PAGE_TEST_IDS.nameHeading)).textContent).toBe(
      "Sharma Builders",
    );
    expect(screen.getByTestId(PARTY_PAGE_TEST_IDS.balanceText).textContent).toContain(
      "owes ₹5,000.00",
    );
  });
});
