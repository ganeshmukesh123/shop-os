import userEvent from "@testing-library/user-event";
import type { IBackupStatus, IShopProfile } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { SettingsScreen } from "./SettingsScreen";
import { BACKUP_SECTION_TEST_IDS } from "./components/BackupSection/constants";
import { TOAST_TEST_IDS } from "../../../shared/components/Toast/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

const PROFILE_WITH_FOLDER: IShopProfile = {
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

const NO_BACKUP_YET: IBackupStatus = { lastOkAt: null, lastError: null, folder: "/backups" };

function renderSettings(
  handlers: FakeCommandHandlers = {},
  profile: IShopProfile = PROFILE_WITH_FOLDER,
  status: IBackupStatus = NO_BACKUP_YET,
) {
  const fake = installFakeShopos({
    "settings.get": () => profile,
    "settings.update": (savedProfile) => savedProfile,
    "backup.status": () => status,
    ...handlers,
  });
  renderWithTheme(
    <ToastProvider>
      <SettingsScreen />
    </ToastProvider>,
  );
  const callsTo = (commandName: string) =>
    fake.calls.filter((fakeCall) => fakeCall.commandName === commandName);
  return { callsTo };
}

const button = (name: string) =>
  screen.findByRole("button", { name }) as Promise<HTMLButtonElement>;

describe("SettingsScreen backup: what it shows", () => {
  it("shows the backup folder, and says there is no folder chosen when there is none", async () => {
    renderSettings({}, { ...PROFILE_WITH_FOLDER, backupFolder: "" });

    const folderField = await screen.findByTestId(BACKUP_SECTION_TEST_IDS.folderInput);

    expect((folderField as HTMLInputElement).value).toBe("");
    expect(((await button("Back up now")) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says No backup yet until there has been a good one", async () => {
    renderSettings();

    expect(
      await screen.findByTestIdWithText(
        BACKUP_SECTION_TEST_IDS.lastBackupTimeText,
        "No backup yet",
      ),
    ).toBeTruthy();
  });

  it("shows the date and time of the last good backup", async () => {
    renderSettings({}, PROFILE_WITH_FOLDER, {
      ...NO_BACKUP_YET,
      lastOkAt: "2026-11-15T09:30:00.000Z",
    });

    const lastBackup = await screen.findByTestIdWithText(
      BACKUP_SECTION_TEST_IDS.lastBackupText,
      /Last good backup/,
    );

    expect(lastBackup.querySelector("b")!.textContent).toBe(
      new Date("2026-11-15T09:30:00.000Z").toLocaleString(),
    );
  });

  it("shows the words Last backup failed before the reason when the last backup failed", async () => {
    renderSettings({}, PROFILE_WITH_FOLDER, { ...NO_BACKUP_YET, lastError: "Folder is missing" });

    expect((await screen.findByTestId(BACKUP_SECTION_TEST_IDS.failedMessage)).textContent).toBe(
      "Last backup failed Folder is missing",
    );
  });
});

describe("SettingsScreen backup: choosing the folder", () => {
  it("saves the chosen folder with the other settings and says Settings saved", async () => {
    const { callsTo } = renderSettings({ "system.pickFolder": () => ({ path: "/second-drive" }) });

    await userEvent.click(await button("Choose folder"));

    expect(await screen.findByTestIdWithText(TOAST_TEST_IDS.text, "Settings saved")).toBeTruthy();
    expect(callsTo("settings.update")[0]!.input).toEqual({
      ...PROFILE_WITH_FOLDER,
      backupFolder: "/second-drive",
    });
  });

  it("changes nothing when the folder dialog is cancelled", async () => {
    const { callsTo } = renderSettings({ "system.pickFolder": () => ({ path: null }) });

    await userEvent.click(await button("Choose folder"));
    await screen.findByTestId(BACKUP_SECTION_TEST_IDS.chooseFolderButton);

    expect(callsTo("settings.update")).toHaveLength(0);
  });
});

describe("SettingsScreen backup: Back up now", () => {
  it("backs up, says Backup complete, and reads the status again", async () => {
    const { callsTo } = renderSettings({
      "backup.run": () => ({ path: "/backups/shopos.sqlite", finishedAt: "2026-11-15T09:30:00Z" }),
    });
    const statusReadsBefore = 1;

    await userEvent.click(await button("Back up now"));

    expect(await screen.findByTestIdWithText(TOAST_TEST_IDS.text, "Backup complete")).toBeTruthy();
    expect(callsTo("backup.run")).toHaveLength(1);
    await screen.findByTestId(BACKUP_SECTION_TEST_IDS.backUpNowButton);
    expect(callsTo("backup.status").length).toBeGreaterThan(statusReadsBefore);
  });

  it("shows the reason in an error toast when the backup fails, and reads the status again", async () => {
    const { callsTo } = renderSettings({
      "backup.run": () => {
        throw Object.assign(new Error("The drive is not connected"), { code: "BACKUP_FAILED" });
      },
    });

    await userEvent.click(await button("Back up now"));

    expect((await screen.findByTestId(TOAST_TEST_IDS.message)).textContent).toBe(
      "Error The drive is not connected",
    );
    expect(callsTo("backup.status").length).toBeGreaterThan(1);
  });
});
// Restore from file is the RestoreBackupDialog flow, tested in ../RestoreBackupDialog/.
