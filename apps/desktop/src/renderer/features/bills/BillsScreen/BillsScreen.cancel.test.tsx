import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildBill, buildBillLine } from "../../../../../tests/helpers/billFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { BillsScreen } from "./BillsScreen";
import { BILL_ROW_TEST_IDS } from "./components/BillRow/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../billing/BillView/components/BillActions/constants";
import { CANCEL_REASON_FIELD_TEST_IDS } from "./components/CancelBillDialog/CancelReasonField/constants";
import { CANCEL_BILL_DIALOG_TEST_IDS } from "./components/CancelBillDialog/constants";
import { CANCEL_DIALOG_BUTTONS_TEST_IDS } from "./components/CancelBillDialog/CancelDialogButtons/constants";
import { CANCELLED_BANNER_TEST_IDS } from "../../billing/BillView/components/CancelledBanner/constants";
import { RESTORE_BACKUP_DIALOG_TEST_IDS } from "../../settings/SettingsScreen/components/RestoreBackupDialog/constants";
import { BILL_HEADER_TEST_IDS } from "../../billing/BillView/components/BillHeader/constants";
import { BILL_VIEW_LINES_TABLE_TEST_IDS } from "../../billing/BillView/components/BillLinesTable/constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

const SAVED_BILL = buildBill();
const CANCELLED_BILL = buildBill({
  status: "cancelled",
  cancelReason: "Wrong item",
  cancelledAt: "2026-11-15T10:00:00.000Z",
});

function renderOpenedBill(bill = SAVED_BILL) {
  installFakeShopos({
    "bills.list": () => ({ bills: [bill], total: 1 }),
    "bills.gaps": () => ({ gaps: [] }),
    "bills.get": () => ({ bill, lines: [buildBillLine()] }),
    "bills.cancel": () => ({ bill: CANCELLED_BILL }),
  });
  renderWithTheme(
    <ToastProvider>
      <BillsScreen />
    </ToastProvider>,
  );
}

const openBill = async () =>
  userEvent.click(await screen.findByTestId(BILL_ROW_TEST_IDS.openButton));

describe("Bills screen: cancelling an opened bill (spec US3 scenario 5)", () => {
  it("cancels with a reason and then shows the CANCELLED banner with the reason", async () => {
    renderOpenedBill();
    await openBill();

    await userEvent.click(await screen.findByTestId(BILL_ACTIONS_TEST_IDS.cancelBillButton));
    await userEvent.type(
      screen.getByTestId(CANCEL_REASON_FIELD_TEST_IDS.reasonInput),
      "Wrong item",
    );
    await userEvent.click(
      within(
        screen.getByTestIdWithRole(CANCEL_BILL_DIALOG_TEST_IDS.dialog, { role: "alertdialog" }),
      ).getByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.cancelBillButton),
    );

    expect(
      await screen.findByTestIdWithText(
        CANCELLED_BANNER_TEST_IDS.cancelledMessage,
        /This bill was cancelled\. Reason: Wrong item\./,
      ),
    ).toBeTruthy();
    expect(screen.getAllByText("Cancelled").length).toBeGreaterThan(0);
    expect(screen.queryByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.dialog)).toBeNull();
  });

  it("offers no cancel on a bill that is already cancelled, and keeps its number and lines", async () => {
    renderOpenedBill(CANCELLED_BILL);
    await openBill();

    expect(
      await screen.findByTestIdWithText(
        CANCELLED_BANNER_TEST_IDS.cancelledMessage,
        /This bill was cancelled/,
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.cancelBillButton)).toBeNull();
    expect(screen.getByTestId(BILL_HEADER_TEST_IDS.titleHeading)).toBeTruthy();
    expect(
      screen.getByTestIdWithText(BILL_VIEW_LINES_TABLE_TEST_IDS.nameCell, "Pipe 20mm"),
    ).toBeTruthy();
  });

  it("shows no edit or delete control on a saved bill (constitution I)", async () => {
    renderOpenedBill();
    await openBill();

    await screen.findByTestId(BILL_ACTIONS_TEST_IDS.printButton);

    expect(screen.queryByRole("button", { name: /edit|delete|remove/i })).toBeNull();
  });
});
