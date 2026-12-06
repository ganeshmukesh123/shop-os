import userEvent from "@testing-library/user-event";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { buildBill, buildBillLine } from "../../../../../tests/helpers/billFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { BillsScreen } from "./BillsScreen";
import { BILL_ROW_TEST_IDS } from "./components/BillRow/constants";
import { BILL_HEADER_TEST_IDS } from "../../billing/BillView/components/BillHeader/constants";
import { BILL_VIEW_LINES_TABLE_TEST_IDS } from "../../billing/BillView/components/BillLinesTable/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../billing/BillView/components/BillActions/constants";
import { BILLS_FILTERS_TEST_IDS } from "./components/BillsFilters/constants";
import { OPEN_BILL_PENDING_TEST_IDS } from "./components/OpenBill/OpenBillPending/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

const SAVED_BILL = buildBill();

function renderBillsScreen(handlers: FakeCommandHandlers = {}) {
  const fakeShopos = installFakeShopos({
    "bills.list": () => ({ bills: [SAVED_BILL], total: 1 }),
    "bills.gaps": () => ({ gaps: [] }),
    "bills.get": () => ({ bill: SAVED_BILL, lines: [buildBillLine()] }),
    ...handlers,
  });
  renderWithTheme(
    <ToastProvider>
      <BillsScreen />
    </ToastProvider>,
  );
  return fakeShopos;
}

const countCalls = (calls: { commandName: string }[], commandName: string) =>
  calls.filter((call) => call.commandName === commandName).length;

const openSavedBill = async () =>
  userEvent.click(await screen.findByTestId(BILL_ROW_TEST_IDS.openButton));

describe("BillsScreen opening a bill (spec US3 scenario 5)", () => {
  it("opens the chosen bill in the bill view with its lines and the print actions", async () => {
    const fakeShopos = renderBillsScreen();

    await openSavedBill();

    expect(await screen.findByTestId(BILL_HEADER_TEST_IDS.titleHeading)).toBeTruthy();
    expect(
      screen.getByTestIdWithText(BILL_VIEW_LINES_TABLE_TEST_IDS.nameCell, "Pipe 20mm"),
    ).toBeTruthy();
    expect(screen.getByTestId(BILL_ACTIONS_TEST_IDS.printButton)).toBeTruthy();
    expect(screen.getByTestId(BILL_ACTIONS_TEST_IDS.savePdfButton)).toBeTruthy();
    expect(fakeShopos.calls.find((call) => call.commandName === "bills.get")?.input).toEqual({
      id: "bill-1",
    });
  });

  it("offers a way back to the list and no New bill button", async () => {
    renderBillsScreen();

    await openSavedBill();

    expect(
      await screen.findByTestIdWithRole(BILL_ACTIONS_TEST_IDS.leaveButton, {
        role: "button",
        name: "Back to bills",
      }),
    ).toBeTruthy();
    expect(
      screen.queryByTestIdWithRole(BILL_ACTIONS_TEST_IDS.leaveButton, {
        role: "button",
        name: "New bill",
      }),
    ).toBeNull();
  });

  it("goes back to the list with the search kept, and reads the list again", async () => {
    const fakeShopos = renderBillsScreen();
    await userEvent.type(
      await screen.findByTestIdWithRole(BILLS_FILTERS_TEST_IDS.filterInput, {
        role: "textbox",
        name: "Customer name",
      }),
      "ram",
    );
    await openSavedBill();
    const listReadsBefore = countCalls(fakeShopos.calls, "bills.list");

    await userEvent.click(await screen.findByTestId(BILL_ACTIONS_TEST_IDS.leaveButton));

    expect(
      (
        (await screen.findByTestIdWithRole(BILLS_FILTERS_TEST_IDS.filterInput, {
          role: "textbox",
          name: "Customer name",
        })) as HTMLInputElement
      ).value,
    ).toBe("ram");
    expect(countCalls(fakeShopos.calls, "bills.list")).toBeGreaterThan(listReadsBefore);
  });

  it("shows why a bill cannot be opened and still lets the owner go back", async () => {
    renderBillsScreen({
      "bills.get": () => {
        throw Object.assign(new Error("Bill not found"), { code: "NOT_FOUND" });
      },
    });

    await openSavedBill();

    expect((await screen.findByTestId(OPEN_BILL_PENDING_TEST_IDS.errorMessage)).textContent).toBe(
      "Error Bill not found",
    );
    expect(screen.getByTestId(OPEN_BILL_PENDING_TEST_IDS.backButton)).toBeTruthy();
  });
});
