import { useState } from "react";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IBill } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { buildBill } from "../../../../../../../tests/helpers/billFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { CancelBillDialog } from "./CancelBillDialog";
import { CANCEL_BILL_DIALOG_TEST_IDS } from "./constants";
import { CANCEL_DIALOG_BUTTONS_TEST_IDS } from "./CancelDialogButtons/constants";
import { CANCEL_REASON_FIELD_TEST_IDS } from "./CancelReasonField/constants";
import { RESTORE_BACKUP_DIALOG_TEST_IDS } from "../../../../settings/SettingsScreen/components/RestoreBackupDialog/constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

/** Stands in for BillView: a button that opens the dialog, as the bill view's Cancel bill does. */
function DialogOpener() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open cancel
      </button>
      {isOpen && (
        <CancelBillDialog
          bill={buildBill()}
          onClose={() => setIsOpen(false)}
          onCancelled={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

const CANCELLED_BILL = buildBill({
  status: "cancelled",
  cancelReason: "Wrong item",
  cancelledAt: "2026-11-15T10:00:00.000Z",
});

function renderDialog(
  cancelHandler: () => { bill: IBill } | Promise<{ bill: IBill }> = () => ({
    bill: CANCELLED_BILL,
  }),
) {
  const fakeShopos = installFakeShopos({ "bills.cancel": cancelHandler });
  const onClose = vi.fn();
  const onCancelled = vi.fn();
  renderWithTheme(
    <CancelBillDialog bill={buildBill()} onClose={onClose} onCancelled={onCancelled} />,
  );
  return { fakeShopos, onClose, onCancelled };
}

const confirmButton = () =>
  screen.getByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.cancelBillButton) as HTMLButtonElement;
const reasonField = () => screen.getByTestId(CANCEL_REASON_FIELD_TEST_IDS.reasonInput);

describe("CancelBillDialog (spec US3, FR-017)", () => {
  it("names the bill and says what cancelling does before anything is done", () => {
    renderDialog();

    expect(
      screen.getByTestIdWithRole(CANCEL_BILL_DIALOG_TEST_IDS.dialog, {
        role: "alertdialog",
        name: "Cancel bill C1/26-27/000001",
      }),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        CANCEL_BILL_DIALOG_TEST_IDS.effectText,
        /stock of every line is put back/,
      ),
    ).toBeTruthy();
  });

  it("will not cancel until a reason is typed, and spaces alone are not a reason", async () => {
    renderDialog();
    expect(confirmButton().disabled).toBe(true);

    await userEvent.type(reasonField(), "   ");

    expect(confirmButton().disabled).toBe(true);
  });

  it("sends the trimmed reason and hands back the cancelled bill", async () => {
    const { fakeShopos, onCancelled } = renderDialog();

    await userEvent.type(reasonField(), "  Wrong item ");
    await userEvent.click(confirmButton());

    await waitFor(() => expect(onCancelled).toHaveBeenCalledWith(CANCELLED_BILL));
    expect(fakeShopos.calls.find((call) => call.commandName === "bills.cancel")?.input).toEqual({
      id: "bill-1",
      reason: "Wrong item",
    });
  });

  it("shows why the cancel failed, keeps the reason and stays open", async () => {
    const { onCancelled } = renderDialog(() => {
      throw Object.assign(new Error("This bill is already cancelled"), {
        code: "ALREADY_CANCELLED",
      });
    });

    await userEvent.type(reasonField(), "Wrong item");
    await userEvent.click(confirmButton());

    expect((await screen.findByTestId(CANCEL_BILL_DIALOG_TEST_IDS.errorMessage)).textContent).toBe(
      "Error This bill is already cancelled",
    );
    expect((reasonField() as HTMLInputElement).value).toBe("Wrong item");
    expect(onCancelled).not.toHaveBeenCalled();
  });

  it("closes without cancelling when the owner keeps the bill", async () => {
    const { fakeShopos, onClose } = renderDialog();

    await userEvent.click(screen.getByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.keepBillButton));

    expect(onClose).toHaveBeenCalled();
    expect(fakeShopos.calls).toHaveLength(0);
  });

  it("sends one cancel for bill C1/26-27/000001 even when Cancel bill is clicked twice", async () => {
    const { fakeShopos } = renderDialog(() => new Promise<{ bill: IBill }>(() => undefined));

    await userEvent.type(reasonField(), "Wrong item");
    await userEvent.click(confirmButton());

    expect(confirmButton().disabled).toBe(true);
    await userEvent.click(confirmButton());
    const cancelCalls = fakeShopos.calls.filter((call) => call.commandName === "bills.cancel");
    expect(cancelCalls).toHaveLength(1);
  });
});

describe("CancelBillDialog focus (keyboard-first counter)", () => {
  const openerButton = () => screen.getByRole("button", { name: "Open cancel" });

  it.each([
    ["Escape", () => userEvent.keyboard("{Escape}")],
    [
      "Keep bill",
      () => userEvent.click(screen.getByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.keepBillButton)),
    ],
  ])("gives focus back to the button that opened it after %s", async (_closeWay, closeDialog) => {
    installFakeShopos({ "bills.cancel": () => ({ bill: CANCELLED_BILL }) });
    renderWithTheme(<DialogOpener />);

    await userEvent.click(openerButton());
    await screen.findByTestIdWithRole(CANCEL_BILL_DIALOG_TEST_IDS.dialog, { role: "alertdialog" });
    await closeDialog();

    await waitFor(() =>
      expect(screen.queryByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.dialog)).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(openerButton()));
  });
});
