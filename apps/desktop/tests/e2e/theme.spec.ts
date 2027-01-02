import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { launch } from "./launch";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { ACCESS_IDS } from "../../src/renderer/features/control/constants";
import { AUDIT_VIEWER_TEST_IDS } from "../../src/renderer/features/control/AuditViewer/constants";
import { CASH_SESSION_TEST_IDS } from "../../src/renderer/features/control/CashSession/constants";
import { DAY_CLOSE_TEST_IDS } from "../../src/renderer/features/control/DayClose/constants";
import { PROBLEM_REPORT_TEST_IDS } from "../../src/renderer/features/control/ProblemReport/constants";
import { ROLES_TEST_IDS } from "../../src/renderer/features/control/Roles/constants";
import { USERS_TEST_IDS } from "../../src/renderer/features/control/Users/constants";
import { PARTY_FORM_TEST_IDS } from "../../src/renderer/features/khata/PartyForm/constants";
import { PARTY_IMPORT_TEST_IDS } from "../../src/renderer/features/khata/PartyImport/constants";
import { PARTY_LIST_TEST_IDS } from "../../src/renderer/features/khata/PartyList/constants";
import { PARTY_PAGE_TEST_IDS } from "../../src/renderer/features/khata/PartyPage/constants";
import { RECEIVE_PAYMENT_TEST_IDS } from "../../src/renderer/features/khata/ReceivePayment/constants";
import { REMINDERS_TEST_IDS } from "../../src/renderer/features/khata/Reminders/constants";
import { STATEMENT_SHARE_TEST_IDS } from "../../src/renderer/features/khata/StatementShare/constants";
import { SETTINGS_SCREEN_TEST_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { THEME_PICKER_TEST_IDS } from "../../src/renderer/shared/theme/ThemePicker/constants";

test("document colour scheme follows the chosen appearance", async () => {
  const { app, page } = await launch();
  try {
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings/ })
      .click();
    const documentRoot = page.locator("html");

    await page
      .getByTestId(THEME_PICKER_TEST_IDS.themeOption)
      .and(page.getByRole("radio", { name: "Dark" }))
      .click();
    await expect(documentRoot).toHaveCSS("color-scheme", "dark");

    await page.reload();
    await expect(documentRoot).toHaveCSS("color-scheme", "dark");
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings/ })
      .click();
    await page
      .getByTestId(THEME_PICKER_TEST_IDS.themeOption)
      .and(page.getByRole("radio", { name: "Light" }))
      .click();
    await expect(documentRoot).toHaveCSS("color-scheme", "light");
    await expect(documentRoot).not.toHaveAttribute("style", /color-scheme/);
  } finally {
    await app.close();
  }
});

// Spec 018 T035: the choice lives in the shop database, so a new page origin (PR C), whose
// localStorage starts empty, keeps it; and an old localStorage choice is copied in once.
function readSavedTheme(dataDir: string): string {
  const databaseFile = path.join(dataDir, "shopos.sqlite");
  const statement = "select coalesce(theme, 'NULL') from shop_profile";
  return execFileSync("sqlite3", [databaseFile, statement], { encoding: "utf8" }).trim();
}

test("the theme survives losing the page's local storage", async () => {
  const { app, page, dataDir } = await launch();
  try {
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings/ })
      .click();
    await page
      .getByTestId(THEME_PICKER_TEST_IDS.themeOption)
      .and(page.getByRole("radio", { name: "Dark" }))
      .click();
    await expect.poll(() => readSavedTheme(dataDir)).toBe("dark");

    await page.evaluate(() => window.localStorage.clear());
    await page.reload();

    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  } finally {
    await app.close();
  }
});

test("an old local-storage theme is copied into a database that has none", async () => {
  const firstStart = await launch();
  try {
    // The initial sync writes System to localStorage before saving it in SQLite.
    await expect.poll(() => readSavedTheme(firstStart.dataDir)).toBe("system");
    await firstStart.page.evaluate(() => {
      window.localStorage.setItem("shopos.themePreference", "dark");
    });
  } finally {
    await firstStart.app.close();
  }
  // A counter that last ran before migration 0015: the database has no theme yet.
  const databaseFile = path.join(firstStart.dataDir, "shopos.sqlite");
  execFileSync("sqlite3", [databaseFile, "update shop_profile set theme = null"]);

  const { app, page, dataDir } = await launch(firstStart.dataDir);
  try {
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    await expect.poll(() => readSavedTheme(dataDir)).toBe("dark");
  } finally {
    await app.close();
  }
});

test("feature 005 control screens render cleanly in System, Light, and Dark (quickstart 6)", async () => {
  const { app, page } = await launch();
  try {
    const documentRoot = page.locator("html");
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();

    const themeModes = [
      { label: "System", scheme: null },
      { label: "Light", scheme: "light" },
      { label: "Dark", scheme: "dark" },
    ] as const;

    for (const { label, scheme } of themeModes) {
      await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.shopTab).click();
      await page
        .getByTestId(THEME_PICKER_TEST_IDS.themeOption)
        .and(page.getByRole("radio", { name: label }))
        .click();

      if (scheme) await expect(documentRoot).toHaveCSS("color-scheme", scheme);

      await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.usersTab).click();
      await expect(page.getByTestId(USERS_TEST_IDS.section)).toBeVisible();

      await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.rolesTab).click();
      await expect(page.getByTestId(ROLES_TEST_IDS.section)).toBeVisible();

      await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.auditTab).click();
      await expect(page.getByTestId(AUDIT_VIEWER_TEST_IDS.section)).toBeVisible();

      await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.cashTab).click();
      await expect(page.getByTestId(CASH_SESSION_TEST_IDS.openButton)).toBeVisible();
      await expect(page.getByTestId(DAY_CLOSE_TEST_IDS.section)).toBeVisible();

      await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.reportsTab).click();
      await expect(page.getByTestId(PROBLEM_REPORT_TEST_IDS.listSection)).toBeVisible();

      await page.getByTestId(PROBLEM_REPORT_TEST_IDS.openButton).click();
      await expect(page.getByTestId(PROBLEM_REPORT_TEST_IDS.dialog)).toBeVisible();
      await page.getByTestId(PROBLEM_REPORT_TEST_IDS.cancelButton).click();
      await expect(page.getByTestId(PROBLEM_REPORT_TEST_IDS.dialog)).toBeHidden();
    }

    // Verify Lock overlay renders in Dark mode and unlocks cleanly.
    await page.getByTestId(ACCESS_IDS.lock).click();
    await expect(page.getByTestId(ACCESS_IDS.pin)).toBeVisible();
    await expect(documentRoot).toHaveCSS("color-scheme", "dark");
    await page.getByTestId(ACCESS_IDS.pin).fill("1256");
    await page.getByTestId(ACCESS_IDS.submit).click();
    await expect(page.getByTestId(ACCESS_IDS.lock)).toBeVisible();
  } finally {
    await app.close();
  }
});

test("feature 004 khata screens render cleanly in System, Light, and Dark (quickstart 5)", async () => {
  const { app, page } = await launch();
  try {
    const documentRoot = page.locator("html");
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();

    // Seed one party so PartyPage, ReceivePayment, and StatementShare can be inspected in every theme.
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
    await page.getByTestId(PARTY_LIST_TEST_IDS.addButton).click();
    await page.getByTestId(PARTY_FORM_TEST_IDS.nameInput).fill("Theme Test Party");
    await page.getByTestId(PARTY_FORM_TEST_IDS.primaryPhoneInput).fill("9876543210");
    await page.getByTestId(PARTY_FORM_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(PARTY_FORM_TEST_IDS.dialog)).toBeHidden();

    const themeModes = [
      { label: "System", scheme: null },
      { label: "Light", scheme: "light" },
      { label: "Dark", scheme: "dark" },
    ] as const;

    for (const { label, scheme } of themeModes) {
      await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.shopTab).click();
      await page
        .getByTestId(THEME_PICKER_TEST_IDS.themeOption)
        .and(page.getByRole("radio", { name: label }))
        .click();

      if (scheme) await expect(documentRoot).toHaveCSS("color-scheme", scheme);

      await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
      await expect(page.getByTestId(PARTY_LIST_TEST_IDS.section)).toBeVisible();

      // Ageing & Reminders views
      await page.getByTestId(PARTY_LIST_TEST_IDS.viewAgeingButton).click();
      await expect(page.getByTestId(PARTY_LIST_TEST_IDS.section)).toBeVisible();
      await page.getByTestId(PARTY_LIST_TEST_IDS.viewRemindersButton).click();
      await expect(page.getByTestId(REMINDERS_TEST_IDS.section)).toBeVisible();
      await page.getByTestId(PARTY_LIST_TEST_IDS.viewPartiesButton).click();

      // Import dialog
      await page.getByTestId(PARTY_LIST_TEST_IDS.importButton).click();
      await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.dialog)).toBeVisible();
      await page.getByTestId(PARTY_IMPORT_TEST_IDS.closeButton).click();

      // PartyPage + ReceivePayment + StatementShare dialogs
      await page.getByRole("button", { name: "Theme Test Party" }).click();
      await expect(page.getByTestId(PARTY_PAGE_TEST_IDS.section)).toBeVisible();

      await page.getByTestId(PARTY_PAGE_TEST_IDS.receivePaymentButton).click();
      await expect(page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.dialog)).toBeVisible();
      await page.getByTestId(RECEIVE_PAYMENT_TEST_IDS.cancelButton).click();

      await page.getByTestId(PARTY_PAGE_TEST_IDS.sendStatementButton).click();
      await expect(page.getByTestId(STATEMENT_SHARE_TEST_IDS.dialog)).toBeVisible();
      await page.getByTestId(STATEMENT_SHARE_TEST_IDS.closeButton).click();

      await page.getByTestId(PARTY_PAGE_TEST_IDS.backButton).click();
    }
  } finally {
    await app.close();
  }
});
