import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { RestoreBackupDialog } from "./RestoreBackupDialog";
import type { IRestoreBackupDialogProps } from "./RestoreBackupDialog.types";
import { RESTORE_BACKUP_DIALOG_TEST_IDS } from "./constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

const PLAN_TEXT =
  "The next bill will be C1/26-27/000127. Bill numbers 121 to 126 will be recorded as lost in the restore.";

function buildProps(overrides: Partial<IRestoreBackupDialogProps> = {}): IRestoreBackupDialogProps {
  return {
    isOpen: true,
    backupFileName: "shopos-20261120-231500.sqlite",
    example: "C1/26-27/000126",
    typedNumber: "",
    planText: null,
    errorMessage: null,
    isBusy: false,
    onTypedNumberChange: vi.fn(),
    onCheck: vi.fn(),
    onRestore: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
}

const restoreButton = () =>
  screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.restoreButton) as HTMLButtonElement;

describe("RestoreBackupDialog (task T084, FR-013b, research D21)", () => {
  it("shows nothing while closed", () => {
    renderWithTheme(<RestoreBackupDialog {...buildProps({ isOpen: false })} />);

    expect(screen.queryByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.dialog)).toBeNull();
  });

  it("names the backup file and warns that everything is replaced", () => {
    renderWithTheme(<RestoreBackupDialog {...buildProps()} />);

    expect(
      screen.getByTestIdWithRole(RESTORE_BACKUP_DIALOG_TEST_IDS.dialog, { role: "alertdialog" }),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        RESTORE_BACKUP_DIALOG_TEST_IDS.titleHeading,
        "Restore from backup",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        RESTORE_BACKUP_DIALOG_TEST_IDS.fileNameText,
        /shopos-20261120-231500\.sqlite/,
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        RESTORE_BACKUP_DIALOG_TEST_IDS.warningText,
        /Restoring replaces ALL current data/,
      ),
    ).toBeTruthy();
  });

  it("asks for the last printed bill number, with the shop's own example", () => {
    renderWithTheme(<RestoreBackupDialog {...buildProps()} />);

    expect(screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.lastBillInput)).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        RESTORE_BACKUP_DIALOG_TEST_IDS.helpText,
        /Example: C1\/26-27\/000126\./,
      ),
    ).toBeTruthy();
  });

  it("says what happens when the owner cannot find the number", () => {
    renderWithTheme(<RestoreBackupDialog {...buildProps()} />);

    expect(
      screen.getByTestIdWithText(
        RESTORE_BACKUP_DIALOG_TEST_IDS.skipNoteText,
        /skips the next 100 bill numbers/,
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(RESTORE_BACKUP_DIALOG_TEST_IDS.skipNoteText, /Lost in restore/),
    ).toBeTruthy();
  });

  it("passes each change of the number to the screen", async () => {
    const props = buildProps();
    renderWithTheme(<RestoreBackupDialog {...props} />);

    await userEvent.type(screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.lastBillInput), "C");

    expect(props.onTypedNumberChange).toHaveBeenCalledWith("C");
  });

  it("cannot restore before the bill numbers are checked", () => {
    renderWithTheme(<RestoreBackupDialog {...buildProps()} />);

    expect(restoreButton().disabled).toBe(true);
  });

  it("checks the numbers when asked", async () => {
    const props = buildProps({ typedNumber: "C1/26-27/000126" });
    renderWithTheme(<RestoreBackupDialog {...props} />);

    await userEvent.click(
      screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.checkBillNumbersButton),
    );

    expect(props.onCheck).toHaveBeenCalledOnce();
    expect(props.onRestore).not.toHaveBeenCalled();
  });

  it("shows the plan with a word, and only then restores", async () => {
    const props = buildProps({ planText: PLAN_TEXT });
    renderWithTheme(<RestoreBackupDialog {...props} />);

    expect(
      screen.getByTestIdWithText(RESTORE_BACKUP_DIALOG_TEST_IDS.planMessage, PLAN_TEXT),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(RESTORE_BACKUP_DIALOG_TEST_IDS.planMessage, "Check"),
    ).toBeTruthy();
    await userEvent.click(restoreButton());

    expect(props.onRestore).toHaveBeenCalledOnce();
  });

  it("cancels without restoring", async () => {
    const props = buildProps({ planText: PLAN_TEXT });
    renderWithTheme(<RestoreBackupDialog {...props} />);

    await userEvent.click(screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.cancelButton));

    expect(props.onCancel).toHaveBeenCalledOnce();
    expect(props.onRestore).not.toHaveBeenCalled();
  });

  it("shows a refused number as an error with its word, and keeps the dialog open", () => {
    renderWithTheme(
      <RestoreBackupDialog {...buildProps({ errorMessage: "That is not a bill number." })} />,
    );

    expect(screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.errorMessage).textContent).toBe(
      "Error That is not a bill number.",
    );
    expect(
      screen.getByTestIdWithRole(RESTORE_BACKUP_DIALOG_TEST_IDS.dialog, { role: "alertdialog" }),
    ).toBeTruthy();
  });

  it("cannot be pressed twice while it works", () => {
    renderWithTheme(<RestoreBackupDialog {...buildProps({ planText: PLAN_TEXT, isBusy: true })} />);

    const isDisabled = (name: RegExp | string) =>
      (screen.getByRole("button", { name }) as HTMLButtonElement).disabled;
    expect(isDisabled(/Restoring/)).toBe(true);
    expect(isDisabled("Check bill numbers")).toBe(true);
    expect(isDisabled("Cancel")).toBe(true);
  });

  it("locks the number while a check or restore runs, so the plan always matches the field", () => {
    renderWithTheme(<RestoreBackupDialog {...buildProps({ isBusy: true })} />);

    const numberField = screen.getByTestId(
      RESTORE_BACKUP_DIALOG_TEST_IDS.lastBillInput,
    ) as HTMLInputElement;
    expect(numberField.disabled).toBe(true);
  });
});
