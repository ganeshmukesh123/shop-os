import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { addItem, launch } from "./launch";
import { SIDE_MENU_TEST_IDS as menu } from "../../src/renderer/app/SideMenu/constants";
import { SETTINGS_SCREEN_TEST_IDS as SETTINGS_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { AUDIT_VIEWER_TEST_IDS as AUDIT_IDS } from "../../src/renderer/features/control/AuditViewer/constants";

function runSqlite(dbPath: string, sqlQuery: string): string {
  return execFileSync("sqlite3", ["-cmd", ".timeout 5000", dbPath, sqlQuery], {
    encoding: "utf8",
  }).trim();
}

test("quickstart 3: price change audited, triggers reject update/delete (SC-002), tamper detected by audit.verify", async () => {
  const { app, page, dataDir } = await launch();
  const dbPath = path.join(dataDir, "shopos.sqlite");
  try {
    await addItem(page, { name: "Audit Pipe", price: "120", qty: "10" });
    const listRes = await page.evaluate(() =>
      window.shopos["items.list"]({ query: "Audit Pipe", limit: 10, offset: 0 }),
    );
    if (!listRes.ok) throw new Error(listRes.message);
    const itemId = listRes.data.items[0]!.id;

    // Step 1: Change item price ₹120 -> ₹125.
    const updateRes = await page.evaluate(
      (id) => window.shopos["items.update"]({ id, pricePaise: 12500 }),
      itemId,
    );
    expect(updateRes.ok).toBe(true);

    // Check AuditViewer UI shows before 12000 / after 12500 and "Chain verified".
    await page
      .getByTestId(menu.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_IDS.auditTab).click();
    await expect(page.getByTestId(AUDIT_IDS.chainBadge)).toHaveText("Chain verified");
    await expect(page.getByTestId(AUDIT_IDS.beforeCell).first()).toContainText("12000");
    await expect(page.getByTestId(AUDIT_IDS.afterCell).first()).toContainText("12500");
  } finally {
    await app.close();
  }

  // Step 2: UPDATE and DELETE on audit_log rejected by append-only SQLite triggers (SC-002).
  const testCopyDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-tamper-"));
  const copyPath = path.join(testCopyDir, "shopos.sqlite");
  fs.copyFileSync(dbPath, copyPath);
  try {
    expect(Number(runSqlite(copyPath, "select count(*) from audit_log;"))).toBeGreaterThan(2);
    expect(() => runSqlite(copyPath, "UPDATE audit_log SET reason = 'x';")).toThrow(
      /audit_log|append|immutable|forbidden|cannot/i,
    );
    expect(() => runSqlite(copyPath, "DELETE FROM audit_log;")).toThrow(
      /audit_log|append|immutable|forbidden|cannot/i,
    );
  } finally {
    fs.rmSync(testCopyDir, { recursive: true, force: true });
  }

  // Step 3: On the closed disposable test DB, drop triggers, corrupt row_hash of seq 2, reopen and verify break.
  const triggers = runSqlite(
    dbPath,
    "select name from sqlite_master where type='trigger' and tbl_name='audit_log'",
  )
    .split("\n")
    .filter(Boolean);
  for (const triggerName of triggers) {
    runSqlite(dbPath, `DROP TRIGGER "${triggerName}";`);
  }
  runSqlite(dbPath, `UPDATE audit_log SET row_hash = '${"f".repeat(64)}' WHERE seq = 2;`);

  const reopened = await launch(dataDir);
  try {
    await reopened.page
      .getByTestId(menu.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await reopened.page.getByTestId(SETTINGS_IDS.auditTab).click();
    await expect(reopened.page.getByTestId(AUDIT_IDS.chainBadge)).toHaveText(
      "Chain broken at entry 2",
    );
    const openExceptions = runSqlite(
      dbPath,
      "select count(*) from exception_event where kind = 'audit_chain' and status = 'open'",
    );
    expect(Number(openExceptions)).toBeGreaterThanOrEqual(1);
  } finally {
    await reopened.app.close();
  }
});
