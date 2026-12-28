import userEvent from "@testing-library/user-event";
import type { IBill } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { buildBill } from "../../../../../tests/helpers/billFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { BillsScreen } from "./BillsScreen";
import { BILL_ROW_TEST_IDS } from "./components/BillRow/constants";
import { BILLS_SCREEN_TEST_IDS } from "./constants";
import { BILLS_FILTERS_TEST_IDS } from "./components/BillsFilters/constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

const SAVED_BILL = buildBill();
const CANCELLED_BILL = buildBill({
  id: "bill-2",
  number: "C1/26-27/000002",
  customerName: null,
  paymentMode: "cash",
  grandTotalPaise: 5_000,
  status: "cancelled",
  cancelReason: "Wrong item",
});

function renderBillsScreen(bills: IBill[], handlers: FakeCommandHandlers = {}) {
  const fakeShopos = installFakeShopos({
    "bills.list": () => ({ bills, total: bills.length }),
    "bills.gaps": () => ({ gaps: [] }),
    ...handlers,
  });
  renderWithTheme(<BillsScreen />);
  return fakeShopos;
}

const listInputs = (calls: { commandName: string; input: unknown }[]) =>
  calls.filter((call) => call.commandName === "bills.list").map((call) => call.input);

describe("BillsScreen list (spec US3, FR-016)", () => {
  it("lists each bill with its number, customer, payment and grand total, and counts them", async () => {
    renderBillsScreen([SAVED_BILL]);

    const row = (await screen.findByTestId(BILL_ROW_TEST_IDS.billNumberRowHeader)).closest("tr")!;

    expect(
      within(row).getByTestIdWithText(BILL_ROW_TEST_IDS.dateCell, "2026-11-15 15:30"),
    ).toBeTruthy();
    expect(within(row).getByTestIdWithText(BILL_ROW_TEST_IDS.customerCell, "Ramesh")).toBeTruthy();
    expect(within(row).getByTestIdWithText(BILL_ROW_TEST_IDS.paymentCell, "UPI")).toBeTruthy();
    expect(within(row).getByTestIdWithText(BILL_ROW_TEST_IDS.totalCell, "₹240.00")).toBeTruthy();
    expect(screen.getByTestIdWithText(BILLS_SCREEN_TEST_IDS.countText, "1 bill")).toBeTruthy();
  });

  it("says Cancelled in words for a cancelled bill and Posted for the others (NFR-011)", async () => {
    renderBillsScreen([SAVED_BILL, CANCELLED_BILL]);

    const cancelledRow = (
      await screen.findByTestIdWithRole(BILL_ROW_TEST_IDS.billNumberRowHeader, {
        role: "rowheader",
        name: "C1/26-27/000002",
      })
    ).closest("tr")!;
    const postedRow = screen
      .getByTestIdWithRole(BILL_ROW_TEST_IDS.billNumberRowHeader, {
        role: "rowheader",
        name: "C1/26-27/000001",
      })
      .closest("tr")!;

    expect(
      within(cancelledRow).getByTestIdWithText(BILL_ROW_TEST_IDS.cancelledBadge, "Cancelled"),
    ).toBeTruthy();
    expect(
      within(postedRow).getByTestIdWithText(BILL_ROW_TEST_IDS.postedText, "Posted"),
    ).toBeTruthy();
    expect(screen.getByTestIdWithText(BILLS_SCREEN_TEST_IDS.countText, "2 bills")).toBeTruthy();
  });

  it("invites the first bill when the shop has none", async () => {
    renderBillsScreen([]);

    expect(
      await screen.findByTestIdWithText(BILLS_SCREEN_TEST_IDS.emptyText, /No bills yet/),
    ).toBeTruthy();
  });

  it("says when more bills match than are shown", async () => {
    renderBillsScreen([SAVED_BILL], { "bills.list": () => ({ bills: [SAVED_BILL], total: 250 }) });

    expect(
      await screen.findByTestIdWithText(
        BILLS_SCREEN_TEST_IDS.countText,
        /250 bills\. Showing the newest 100/,
      ),
    ).toBeTruthy();
  });

  it("shows the reason in an error message when the list cannot be read", async () => {
    renderBillsScreen([], {
      "bills.list": () => {
        throw Object.assign(new Error("The database is busy"), { code: "INTERNAL" });
      },
    });

    expect((await screen.findByTestId(BILLS_SCREEN_TEST_IDS.errorMessage)).textContent).toBe(
      "Error The database is busy",
    );
  });
});

describe("BillsScreen search (spec US3 scenario 5)", () => {
  it("searches by bill number, customer and date range, sending only what was typed", async () => {
    const fakeShopos = renderBillsScreen([]);
    await screen.findByTestIdWithText(BILLS_SCREEN_TEST_IDS.emptyText, /No bills yet/);

    await userEvent.type(
      screen.getByTestIdWithRole(BILLS_FILTERS_TEST_IDS.filterInput, {
        role: "textbox",
        name: "Bill number",
      }),
      "000002",
    );
    await userEvent.type(
      screen.getByTestIdWithRole(BILLS_FILTERS_TEST_IDS.filterInput, {
        role: "textbox",
        name: "Customer name",
      }),
      "ram",
    );
    await userEvent.type(
      screen.getByTestIdWithLabel(BILLS_FILTERS_TEST_IDS.filterInput, "From date"),
      "2026-11-01",
    );
    await userEvent.type(
      screen.getByTestIdWithLabel(BILLS_FILTERS_TEST_IDS.filterInput, "To date"),
      "2026-11-30",
    );

    expect(listInputs(fakeShopos.calls).at(-1)).toEqual({
      number: "000002",
      customer: "ram",
      from: "2026-11-01",
      to: "2026-11-30",
      limit: 100,
      offset: 0,
    });
  });

  it("says No bills match when a search finds nothing", async () => {
    renderBillsScreen([]);
    await screen.findByTestIdWithText(BILLS_SCREEN_TEST_IDS.emptyText, /No bills yet/);

    await userEvent.type(
      screen.getByTestIdWithRole(BILLS_FILTERS_TEST_IDS.filterInput, {
        role: "textbox",
        name: "Customer name",
      }),
      "zz",
    );

    expect(
      await screen.findByTestIdWithText(BILLS_SCREEN_TEST_IDS.emptyText, "No bills match."),
    ).toBeTruthy();
  });

  it("says Loading, not 0 bills, until the list arrives", async () => {
    let answerList: (listResult: { bills: IBill[]; total: number }) => void = () => undefined;
    renderBillsScreen([], {
      "bills.list": () =>
        new Promise((resolveList) => {
          answerList = resolveList;
        }),
    });

    expect(
      await screen.findByTestIdWithText(BILLS_SCREEN_TEST_IDS.countText, "Loading"),
    ).toBeTruthy();
    expect(screen.queryByTestIdWithText(BILLS_SCREEN_TEST_IDS.countText, "0 bills")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();

    answerList({ bills: [SAVED_BILL], total: 1 });

    expect(
      await screen.findByTestIdWithText(BILLS_SCREEN_TEST_IDS.countText, "1 bill"),
    ).toBeTruthy();
  });

  it("clears Ramesh's bills when the next search fails, so they never sit under the new filter", async () => {
    renderBillsScreen([], {
      "bills.list": (listInput) => {
        const isSearchForZz = listInput.customer === "zz";
        if (isSearchForZz) {
          throw Object.assign(new Error("The database is busy"), { code: "INTERNAL" });
        }
        return { bills: [SAVED_BILL], total: 1 };
      },
    });
    await screen.findByTestId(BILL_ROW_TEST_IDS.billNumberRowHeader);

    await userEvent.type(
      screen.getByTestIdWithRole(BILLS_FILTERS_TEST_IDS.filterInput, {
        role: "textbox",
        name: "Customer name",
      }),
      "zz",
    );

    expect((await screen.findByTestId(BILLS_SCREEN_TEST_IDS.errorMessage)).textContent).toBe(
      "Error The database is busy",
    );
    expect(screen.queryByTestId(BILL_ROW_TEST_IDS.billNumberRowHeader)).toBeNull();
    expect(screen.getByTestIdWithText(BILLS_SCREEN_TEST_IDS.countText, "0 bills")).toBeTruthy();
  });
});
