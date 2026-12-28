import userEvent from "@testing-library/user-event";
import type { IShopProfile } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { SettingsScreen } from "../../SettingsScreen";
import { ToastProvider } from "../../../../../shared/components/Toast";
import { BACKUP_SECTION_TEST_IDS } from "../BackupSection/constants";
import { RESTORE_BACKUP_DIALOG_TEST_IDS } from "./constants";
import { TOAST_TEST_IDS } from "../../../../../shared/components/Toast/constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

const SHOP_PROFILE: IShopProfile = {
  name: "Prabhat Hardware",
  address: "",
  phone: "",
  seriesCode: "C1",
  numberTemplate: "{series}/{fy}/{seq}",
  footer: "",
  receiptWidth: "80mm",
  backupFolder: "/backups",
  docTitle: "Estimate",
  roundBillTotal: true,
  timeZone: "Asia/Kolkata",
};

function renderSettings(pickedFile: string | null) {
  const fake = installFakeShopos({
    "settings.get": () => SHOP_PROFILE,
    "backup.status": () => ({ lastOkAt: null, lastError: null, folder: "/backups" }),
    "system.pickBackupFile": () => ({ path: pickedFile }),
    "backup.planRestore": () => ({
      nextBillNo: "C1/26-27/000127",
      gapRecorded: { seqFrom: 121, seqTo: 126, isEstimated: false },
    }),
    "backup.restore": () => ({
      restored: true,
      nextBillNo: "C1/26-27/000127",
      gapRecorded: { seqFrom: 121, seqTo: 126, isEstimated: false },
    }),
  });
  renderWithTheme(
    <ToastProvider>
      <SettingsScreen />
    </ToastProvider>,
  );
  return fake;
}

async function clickRestoreFromFile() {
  await userEvent.click(await screen.findByTestId(BACKUP_SECTION_TEST_IDS.restoreButton));
}

describe("Restore from file on the Settings screen (task T084, FR-013b)", () => {
  it("opens the dialog after a file is chosen, and asks for the last bill number", async () => {
    renderSettings("/backups/shopos-20261120-231500.sqlite");

    await clickRestoreFromFile();

    expect(
      await screen.findByTestIdWithRole(RESTORE_BACKUP_DIALOG_TEST_IDS.dialog, {
        role: "alertdialog",
      }),
    ).toBeTruthy();
    expect(screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.lastBillInput)).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        RESTORE_BACKUP_DIALOG_TEST_IDS.fileNameText,
        /shopos-20261120-231500\.sqlite/,
      ),
    ).toBeTruthy();
  });

  it("shows the next bill and the lost numbers first, then restores that plan", async () => {
    const fake = renderSettings("/backups/shopos-20261120-231500.sqlite");
    await clickRestoreFromFile();

    await userEvent.type(
      await screen.findByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.lastBillInput),
      "C1/26-27/000126",
    );
    await userEvent.click(
      screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.checkBillNumbersButton),
    );
    expect(
      await screen.findByTestIdWithText(
        RESTORE_BACKUP_DIALOG_TEST_IDS.planMessage,
        /Bill numbers 121 to 126 will be recorded as lost in the restore\./,
      ),
    ).toBeTruthy();
    expect(fake.calls.some((call) => call.commandName === "backup.restore")).toBe(false);
    await userEvent.click(screen.getByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.restoreButton));

    expect(fake.calls.at(-1)).toEqual({
      commandName: "backup.restore",
      input: {
        filePath: "/backups/shopos-20261120-231500.sqlite",
        lastIssuedBillNo: "C1/26-27/000126",
        confirmedPreview: {
          nextBillNo: "C1/26-27/000127",
          gapRecorded: { seqFrom: 121, seqTo: 126, isEstimated: false },
        },
      },
    });
    expect(
      await screen.findByTestIdWithText(
        TOAST_TEST_IDS.text,
        /The next bill will be C1\/26-27\/000127\./,
      ),
    ).toBeTruthy();
  });

  it("does nothing when the owner cancels the file dialog", async () => {
    const fake = renderSettings(null);

    await clickRestoreFromFile();

    expect(screen.queryByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.dialog)).toBeNull();
    expect(fake.calls.some((call) => call.commandName === "backup.restore")).toBe(false);
  });

  it("does not restore when the owner cancels the dialog", async () => {
    const fake = renderSettings("/backups/shopos-20261120-231500.sqlite");
    await clickRestoreFromFile();

    await userEvent.click(await screen.findByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.cancelButton));

    expect(screen.queryByTestId(RESTORE_BACKUP_DIALOG_TEST_IDS.dialog)).toBeNull();
    expect(fake.calls.some((call) => call.commandName === "backup.restore")).toBe(false);
  });
});
