import userEvent from "@testing-library/user-event";
import {
  seedPermissions,
  type IBackupStatus,
  type IShopProfile,
  type RoleCode,
} from "@shopos/core";
import { installFakeShopos } from "../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../tests/helpers/testIdQueries";
import { App } from "../../app/App";
import { SIDE_MENU_TEST_IDS as MENU_IDS } from "../../app/SideMenu/constants";
import { ToastProvider } from "../../shared/components/Toast";
import { ITEMS_SCREEN_TEST_IDS as ITEMS_IDS } from "../inventory/ItemsScreen/constants";
import { SETTINGS_SCREEN_TEST_IDS as SETTINGS_IDS } from "../settings/SettingsScreen/constants";
import { BACKUP_SECTION_TEST_IDS as BACKUP_IDS } from "../settings/SettingsScreen/components/BackupSection/constants";
import { AccessGate } from "./AccessGate";

const SHOP_PROFILE: IShopProfile = {
  name: "Prabhat Hardware",
  address: "Main Road",
  phone: "9800000000",
  seriesCode: "C1",
  numberTemplate: "{series}/{fy}/{seq}",
  footer: "Thank you",
  receiptWidth: "80mm",
  backupFolder: "/backups",
  docTitle: "Estimate",
  roundBillTotal: true,
  timeZone: "Asia/Kolkata",
  idleLockMinutes: 5,
  managerDelegatedKinds: [],
};

const BACKUP_STATUS: IBackupStatus = {
  lastOkAt: null,
  lastError: null,
  folder: "/backups",
};

function permissionsFor(role: RoleCode): string[] {
  return Array.from(seedPermissions(role, 0).entries())
    .filter(([, rule]) => rule.mode !== "deny")
    .map(([key]) => key);
}

function renderAppAs(role: RoleCode) {
  const user = { id: `user-${role}`, name: `Test ${role}`, role };
  installFakeShopos({
    "session.current": () => ({
      needsSetup: false,
      isLocked: false,
      accounts: [{ id: user.id, name: user.name }],
      user,
      permissions: permissionsFor(role),
    }),
    "session.touch": () => ({ lockAtMs: Date.now() + 300_000 }),
    "settings.get": () => SHOP_PROFILE,
    "settings.clockCheck": () => ({ warnings: [] }),
    "backup.status": () => BACKUP_STATUS,
    "items.list": () => ({ items: [], total: 0 }),
    "items.counts": () => ({ allActive: 0, needsCorrection: 0, families: 0, inactive: 0 }),
    "items.listRows": () => ({ rows: [], total: 0, itemTotal: 0 }),
    "bills.draft.load": () => ({ payload: null }),
    "bills.list": () => ({ bills: [], total: 0 }),
    "bills.gaps": () => ({ gaps: [] }),
    "catalogue.categories.list": () => ({ categories: [] }),
    "catalogue.brands.list": () => ({ brands: [] }),
    "catalogue.units.list": () => ({ units: [] }),
  });
  renderWithTheme(
    <ToastProvider>
      <AccessGate>
        <App />
      </AccessGate>
    </ToastProvider>,
  );
}

describe("Role-based UI visibility (T027)", () => {
  it("hides billing and item-edit actions for Godown and lands on Items", async () => {
    renderAppAs("godown");
    await screen.findByTestId(MENU_IDS.nav);

    const entries = screen.getAllByTestId(MENU_IDS.entryButton).map((button) => button.textContent);
    expect(entries).toEqual(["Items", "Settings"]);
    expect(await screen.findByTestId(ITEMS_IDS.titleHeading)).toBeTruthy();
    expect(screen.queryByTestId(ITEMS_IDS.addButton)).toBeNull();
  });

  it("hides export, settings edit, and Users/Roles tabs for Counter", async () => {
    renderAppAs("counter");
    await screen.findByTestId(MENU_IDS.nav);

    const entries = screen.getAllByTestId(MENU_IDS.entryButton).map((button) => button.textContent);
    expect(entries).toEqual(["Items", "New bill", "Bills", "Settings"]);

    await userEvent.click(
      screen.getByTestIdWithRole(MENU_IDS.entryButton, { role: "button", name: "Settings" }),
    );
    await screen.findByTestId(SETTINGS_IDS.titleHeading);
    expect(screen.queryByTestId(SETTINGS_IDS.usersTab)).toBeNull();
    expect(screen.queryByTestId(SETTINGS_IDS.rolesTab)).toBeNull();
    expect(screen.queryByTestId(SETTINGS_IDS.saveButton)).toBeNull();
    expect(screen.queryByTestId(BACKUP_IDS.backUpNowButton)).toBeNull();
  });

  it("shows export and bills for Accountant while hiding New bill and admin tabs", async () => {
    renderAppAs("accountant");
    await screen.findByTestId(MENU_IDS.nav);

    const entries = screen.getAllByTestId(MENU_IDS.entryButton).map((button) => button.textContent);
    expect(entries).toEqual(["Items", "Bills", "Settings"]);

    await userEvent.click(
      screen.getByTestIdWithRole(MENU_IDS.entryButton, { role: "button", name: "Settings" }),
    );
    await screen.findByTestId(SETTINGS_IDS.titleHeading);
    expect(screen.queryByTestId(SETTINGS_IDS.usersTab)).toBeNull();
    expect(screen.queryByTestId(SETTINGS_IDS.saveButton)).toBeNull();
    expect(screen.getByTestId(BACKUP_IDS.backUpNowButton)).toBeTruthy();
  });

  it("shows all menu entries and owner admin tabs for Owner", async () => {
    renderAppAs("owner");
    await screen.findByTestId(MENU_IDS.nav);

    const entries = screen.getAllByTestId(MENU_IDS.entryButton).map((button) => button.textContent);
    expect(entries).toEqual(["Items", "New bill", "Bills", "Tinting", "Settings"]);

    await userEvent.click(
      screen.getByTestIdWithRole(MENU_IDS.entryButton, { role: "button", name: "Settings" }),
    );
    await screen.findByTestId(SETTINGS_IDS.titleHeading);
    expect(screen.getByTestId(SETTINGS_IDS.usersTab)).toBeTruthy();
    expect(screen.getByTestId(SETTINGS_IDS.rolesTab)).toBeTruthy();
    expect(screen.getByTestId(SETTINGS_IDS.saveButton)).toBeTruthy();
    expect(screen.getByTestId(BACKUP_IDS.backUpNowButton)).toBeTruthy();
  });
});
