import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { addItem, launch } from "./launch";
import { ACCESS_IDS as ids } from "../../src/renderer/features/control/constants";
import { USERS_TEST_IDS as USER_IDS } from "../../src/renderer/features/control/Users/constants";
import { SIDE_MENU_TEST_IDS as menu } from "../../src/renderer/app/SideMenu/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { BILL_HEADER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillHeader/constants";
import { SETTINGS_SCREEN_TEST_IDS as SETTINGS_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { BACKUP_SECTION_TEST_IDS as BACKUP_IDS } from "../../src/renderer/features/settings/SettingsScreen/components/BackupSection/constants";

function querySqlite(dataDir: string, sqlQuery: string): string {
  return execFileSync(
    "sqlite3",
    ["-cmd", ".timeout 5000", path.join(dataDir, "shopos.sqlite"), sqlQuery],
    { encoding: "utf8" },
  ).trim();
}

async function signInAs(page: Page, accountName: string, pin: string) {
  await page.getByTestId(ids.tile).filter({ hasText: accountName }).click();
  await page.getByTestId(ids.pin).fill(pin);
  await page.getByTestId(ids.submit).click();
  await expect(page.getByTestId(menu.nav)).toBeVisible();
}

async function createStaffUser(page: Page, name: string, roleLabel: string, pin: string) {
  await page.getByTestId(USER_IDS.addButton).click();
  await page.getByTestId(USER_IDS.nameInput).fill(name);
  await page.getByTestId(USER_IDS.roleSelect).click();
  await page.getByRole("option", { name: roleLabel }).click();
  await page.getByTestId(USER_IDS.pinInput).fill(pin);
  await page.getByTestId(USER_IDS.saveButton).click();
  await expect(page.getByTestId(USER_IDS.userRow).filter({ hasText: name })).toBeVisible();
}

test("setup, lock, unlock, recover once, restart and sign in with the new PIN", async () => {
  const { app, page, dataDir } = await launch(undefined, false);
  const field = (key: keyof typeof ids) => page.getByTestId(ids[key]);
  try {
    await expect(page.getByTestId(menu.nav)).toHaveCount(0);
    await field("name").fill("Shop owner");
    await field("pin").fill("4826");
    await field("confirm").fill("4826");
    await field("submit").click();
    const recoveryCode = await field("code").innerText();
    await field("saved").click();
    await field("account").waitFor();
    await field("pin").fill("4826");
    await field("submit").click();
    await field("lock").click();
    await expect(page.getByTestId(menu.nav)).not.toBeVisible();
    await field("pin").fill("1234");
    await field("submit").click();
    await expect(field("error")).toBeVisible();
    await field("pin").fill("4826");
    await field("submit").click();
    await field("exit").click();
    await field("forgot").click();
    await field("recovery").fill(recoveryCode);
    await field("pin").fill("7777");
    await field("confirm").fill("7777");
    await field("submit").click();
    await expect(field("code")).toBeVisible();
    expect(await field("code").innerText()).not.toBe(recoveryCode);
    await field("saved").click();
    await field("forgot").click();
    await field("recovery").fill(recoveryCode);
    await field("pin").fill("9999");
    await field("confirm").fill("9999");
    await field("submit").click();
    await expect(field("error")).toBeVisible();
  } finally {
    await app.close();
  }

  // Quickstart 1 step 6: verify via sqlite3 CLI that no PIN is readable and hashes use scrypt$.
  const storedHashes = querySqlite(dataDir, "select pin_hash from app_user").split("\n");
  expect(storedHashes.length).toBeGreaterThanOrEqual(1);
  for (const hash of storedHashes) {
    expect(hash.startsWith("scrypt$")).toBe(true);
  }
  const dumpedUsersAndAudit = querySqlite(
    dataDir,
    "select group_concat(pin_hash) from app_user; select group_concat(coalesce(before_json,'') || coalesce(after_json,'')) from audit_log;",
  );
  expect(dumpedUsersAndAudit).not.toContain("4826");
  expect(dumpedUsersAndAudit).not.toContain("7777");

  const reopened = await launch(dataDir, false);
  try {
    await reopened.page.getByTestId(ids.account).waitFor();
    await reopened.page.getByTestId(ids.pin).fill("7777");
    await reopened.page.getByTestId(ids.submit).click();
    await expect(reopened.page.getByTestId(menu.nav)).toBeVisible();
  } finally {
    await reopened.app.close();
  }
});

test("quickstart 1: roles, lockout, quick-switch bill authorship, live permission revoke and sqlite3 check", async () => {
  const { app, page, dataDir } = await launch();
  try {
    await addItem(page, { name: "Primer 1L", price: "250", qty: "20" });

    // Lower idle lock to 1 minute and create one user per role in Settings -> Users.
    await page
      .getByTestId(menu.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_IDS.idleLockInput).fill("1");
    await page.getByTestId(SETTINGS_IDS.saveButton).click();

    await page.getByTestId(SETTINGS_IDS.usersTab).click();
    await createStaffUser(page, "Ramesh Manager", "Manager", "2222");
    await createStaffUser(page, "Suresh Counter", "Counter", "3333");
    await createStaffUser(page, "Mahesh Godown", "Godown", "4444");
    await createStaffUser(page, "Anil Accountant", "Accountant", "5555");

    // Step 2: Counter cannot export data (hidden in UI + refused by IPC guard).
    await page.getByTestId(ids.exit).click();
    await signInAs(page, "Suresh Counter", "3333");
    await page
      .getByTestId(menu.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await expect(page.getByTestId(BACKUP_IDS.backUpNowButton)).toHaveCount(0);
    const counterExportResult = await page.evaluate(() => window.shopos["backup.run"]({}));
    expect(counterExportResult).toMatchObject({ ok: false, code: "PERMISSION_DENIED" });

    // Step 2: Godown cannot create a bill (hidden in UI + refused by IPC guard).
    await page.getByTestId(ids.exit).click();
    await signInAs(page, "Mahesh Godown", "4444");
    await expect(page.getByTestId(menu.entryButton).filter({ hasText: /^New bill$/ })).toHaveCount(
      0,
    );
    const godownBillResult = await page.evaluate(() =>
      window.shopos["bills.save"]({
        clientBillId: crypto.randomUUID(),
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [],
      }),
    );
    expect(godownBillResult).toMatchObject({ ok: false, code: "PERMISSION_DENIED" });

    // Steps 3 & 4: Half-made bill survives lock + quick-switch; saving records the new user and audits switch.
    await page.getByTestId(ids.exit).click();
    await signInAs(page, "Ramesh Manager", "2222");
    await page
      .getByTestId(menu.entryButton)
      .filter({ hasText: /^New bill$/ })
      .click();
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("Primer");
    await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
    await page.keyboard.press("Enter");

    await page.getByTestId(ids.lock).click();
    await signInAs(page, "Suresh Counter", "3333");
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(BILL_HEADER_TEST_IDS.titleHeading)).toBeVisible();

    // Step 7: Owner removes item.edit from Manager -> Manager's next save is refused & change audited.
    await page.getByTestId(ids.exit).click();
    await signInAs(page, "Test owner", "1256");
    const revokeResult = await page.evaluate(() =>
      window.shopos["roles.setPermission"]({
        roleCode: "manager",
        permission: "item.edit",
        mode: "deny",
      }),
    );
    expect(revokeResult).toMatchObject({ ok: true });

    await page.getByTestId(ids.exit).click();
    await signInAs(page, "Ramesh Manager", "2222");
    const blockedItemSave = await page.evaluate(() =>
      window.shopos["items.create"]({
        name: "Blocked Bolt",
        unit: "pcs",
        pricePaise: 1000,
        openingQtyMilli: 1000,
      }),
    );
    expect(blockedItemSave).toMatchObject({ ok: false, code: "PERMISSION_DENIED" });

    // Step 5: 5 wrong PIN attempts lock the account for 30 seconds.
    await page.getByTestId(ids.exit).click();
    await page.getByTestId(ids.tile).filter({ hasText: "Anil Accountant" }).click();
    for (let attemptIndex = 0; attemptIndex < 5; attemptIndex += 1) {
      await expect(page.getByTestId(ids.pin)).toBeEditable();
      await page.getByTestId(ids.pin).fill("9999");
      await page.getByTestId(ids.submit).click();
      await expect(page.getByTestId(ids.pin)).toHaveValue("");
      await expect(page.getByTestId(ids.error)).toBeVisible();
    }
    await expect(page.getByTestId(ids.error)).toContainText(/Try again in \d+ second/);
  } finally {
    await app.close();
  }

  // Verify bill authorship (Counter user), switch audit, permission edit audit, and scrypt$ hashes via sqlite3 CLI.
  const billAuthorName = querySqlite(
    dataDir,
    "select u.name from bill b join app_user u on u.id = b.user_id limit 1",
  );
  expect(billAuthorName).toBe("Suresh Counter");

  const auditActions = querySqlite(dataDir, "select action from audit_log order by seq");
  expect(auditActions).toContain("user.switch");
  expect(auditActions).toContain("permission.update");

  const allHashes = querySqlite(dataDir, "select pin_hash from app_user").split("\n");
  expect(allHashes).toHaveLength(5);
  for (const hash of allHashes) {
    expect(hash.startsWith("scrypt$")).toBe(true);
  }
  const combinedDump = querySqlite(
    dataDir,
    "select group_concat(pin_hash) from app_user; select group_concat(coalesce(before_json,'') || coalesce(after_json,'')) from audit_log;",
  );
  for (const rawPin of ["1256", "2222", "3333", "4444", "5555"]) {
    expect(combinedDump).not.toContain(rawPin);
  }
});
