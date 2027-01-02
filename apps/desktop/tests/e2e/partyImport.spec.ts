import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { PARTY_IMPORT_TEST_IDS } from "../../src/renderer/features/khata/PartyImport";
import { PARTY_LIST_TEST_IDS } from "../../src/renderer/features/khata/PartyList/constants";
import { SETTINGS_SCREEN_TEST_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { launch } from "./launch";

function buildQuickstart4Csvs(tmpDir: string): { badCsv: string; cleanCsv: string } {
  const header =
    "name,type,phones,address,area,pin,gstin,tier,limit,days,opening_balance,as_of_date";
  // 100 parties totaling ₹8,45,320.00 = 84,532,000 paise.
  // First 99 parties: ₹8,450.00 each = ₹8,36,550.00; 100th party: ₹8,770.00 -> total ₹8,45,320.00!
  const cleanLines = [header];
  const badLines = [header];

  for (let idx = 1; idx <= 100; idx += 1) {
    const rupees = idx < 100 ? "8450.00" : "8770.00";
    // Rows 2 and 3 share the same phone (2 duplicate phones group)
    const phone = idx === 2 || idx === 3 ? "9876543210" : `98765${String(10000 + idx).slice(-5)}`;
    const cleanLine = `Import Party ${String(idx).padStart(3, "0")},contractor,${phone},Main Road,Market,400001,,retail,100000,30,${rupees},2026-04-01`;
    cleanLines.push(cleanLine);

    if (idx === 10 || idx === 20 || idx === 30) {
      // 3 bad rows (invalid phone)
      badLines.push(
        `Import Party ${String(idx).padStart(3, "0")},contractor,12345,Main Road,Market,400001,,retail,100000,30,${rupees},2026-04-01`,
      );
    } else {
      badLines.push(cleanLine);
    }
  }

  const badCsv = path.join(tmpDir, "parties-bad.csv");
  const cleanCsv = path.join(tmpDir, "parties-clean.csv");
  fs.writeFileSync(badCsv, badLines.join("\n"), "utf8");
  fs.writeFileSync(cleanCsv, cleanLines.join("\n"), "utf8");
  return { badCsv, cleanCsv };
}

/**
 * Feature 004 Quickstart 4 (T045):
 * 100 parties totaling ₹8,45,320.00 with 3 bad rows and 2 duplicate phones:
 * - Refuses commit with PREVIEW_HAS_ERRORS while bad rows remain
 * - Refuses commit with TOTAL_MISMATCH when typed total differs by 1 paisa
 * - Commits atomically when exact total confirmed (100 parties, 100 opening entries, ledger total ₹8,45,320.00)
 * - Re-importing the exact same file posts 0 new parties and 0 new entries
 */
test("opening balances import: error gate, total confirmation, atomic commit, and idempotent re-import", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-e2e-import-"));
  const { badCsv, cleanCsv } = buildQuickstart4Csvs(tmpDir);
  const { app, page, dataDir } = await launch();

  try {
    // Open Settings -> Parties & Khata -> Import opening balances.
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
    await page.getByTestId(PARTY_LIST_TEST_IDS.importButton).click();
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.dialog)).toBeVisible();

    // 1. Preview file with 3 bad rows & 2 duplicate phones -> 97 valid rows, 3 errors, duplicate group.
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.filePathInput).fill(badCsv);
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.previewButton).click();
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.rowsOkText)).toHaveText("97");
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.errorRow)).toHaveCount(3);
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.duplicatesBox)).toContainText("Same phone");
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.duplicatesBox)).toContainText("9876543210");

    // Try committing with errors still present -> PREVIEW_HAS_ERRORS.
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.confirmTotalInput).fill("819970.00");
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.commitButton).click();
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.errorMessage)).toContainText("Fix 3 error");

    // 2. Preview corrected file (100 valid rows totaling ₹8,45,320.00).
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.filePathInput).fill(cleanCsv);
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.previewButton).click();
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.rowsOkText)).toHaveText("100");
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.openingTotalText)).toContainText(
      "₹8,45,320.00",
    );

    // Confirm with wrong total (off by 1 paisa) -> TOTAL_MISMATCH.
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.confirmTotalInput).fill("845319.99");
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.commitButton).click();
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.errorMessage)).toContainText(
      "does not match",
    );

    // Confirm with exact total 845320.00 -> commits 100 parties and 100 opening entries.
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.confirmTotalInput).fill("845320.00");
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.commitButton).click();
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.successBanner)).toContainText(
      "Created 100 parties and posted 100 opening balances.",
    );
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.closeButton).click();

    // Verify balances button passes with 0 mismatches.
    await page.getByTestId(PARTY_LIST_TEST_IDS.verifyButton).click();
    await expect(page.getByTestId(PARTY_LIST_TEST_IDS.verifyMessage)).toContainText(
      "All party balances match the ledger (100).",
    );

    // 3. Re-import the exact same corrected file -> 0 created, 0 posted.
    await page.getByTestId(PARTY_LIST_TEST_IDS.importButton).click();
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.filePathInput).fill(cleanCsv);
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.previewButton).click();
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.confirmTotalInput).fill("845320.00");
    await page.getByTestId(PARTY_IMPORT_TEST_IDS.commitButton).click();
    await expect(page.getByTestId(PARTY_IMPORT_TEST_IDS.successBanner)).toContainText(
      "Created 0 parties and posted 0 opening balances.",
    );
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Confirm exact ledger sum equals 84,532,000 paise (₹8,45,320.00).
  const ledgerSum = execFileSync(
    "sqlite3",
    [
      path.join(dataDir, "shopos.sqlite"),
      "select sum(amount_paise) from party_ledger_entry where entry_type = 'opening_balance';",
    ],
    { encoding: "utf8" },
  ).trim();
  expect(Number(ledgerSum)).toBe(84_532_000);
});
