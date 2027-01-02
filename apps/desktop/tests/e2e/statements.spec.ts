import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { PARTY_LIST_TEST_IDS } from "../../src/renderer/features/khata/PartyList/constants";
import { PARTY_PAGE_TEST_IDS } from "../../src/renderer/features/khata/PartyPage/constants";
import {
  REMINDERS_TEST_IDS,
  TEMPLATE_EDITOR_TEST_IDS,
} from "../../src/renderer/features/khata/Reminders";
import { STATEMENT_SHARE_TEST_IDS } from "../../src/renderer/features/khata/StatementShare";
import { SETTINGS_SCREEN_TEST_IDS } from "../../src/renderer/features/settings/SettingsScreen/constants";
import { launch } from "./launch";

function seedOverdueParties(dataDir: string, count: number): void {
  const dbPath = path.join(dataDir, "shopos.sqlite");
  const ids = execFileSync(
    "sqlite3",
    [dbPath, `select business_id || '|' || shop_id || '|' || device_id from shop_profile limit 1;`],
    { encoding: "utf8" },
  ).trim();
  const [businessId, shopId, deviceId] = ids.split("|");
  const tierId = execFileSync(
    "sqlite3",
    [dbPath, `select id from price_tier where code = 'retail' limit 1;`],
    { encoding: "utf8" },
  ).trim();

  const statements: string[] = [
    `UPDATE shop_profile SET upi_vpa = 'shopos@okicici', upi_payee_name = 'Shop OS Paints';`,
  ];

  const now = Date.now();
  const oldDate = new Date(now - 50 * 86_400_000).toISOString().slice(0, 10);

  for (let idx = 1; idx <= count; idx += 1) {
    const partyId = `overdue-party-${idx}`;
    const phoneId = `overdue-phone-${idx}`;
    const entryId = `overdue-entry-${idx}`;
    const phone = `987654${String(1000 + idx)}`;
    const name = idx === 1 ? "Sharma Builders" : `Overdue Party ${idx}`;
    statements.push(
      `INSERT INTO party (id, business_id, shop_id, created_at, updated_at, party_type, name, price_tier_id, credit_limit_paise, credit_days, is_active)
       VALUES ('${partyId}', '${businessId}', '${shopId}', ${now}, ${now}, 'contractor', '${name}', '${tierId}', 5000000, 30, 1);`,
      `INSERT INTO party_phone (id, business_id, shop_id, created_at, updated_at, party_id, phone, is_primary)
       VALUES ('${phoneId}', '${businessId}', '${shopId}', ${now}, ${now}, '${partyId}', '${phone}', 1);`,
      `INSERT INTO party_ledger_entry (id, business_id, shop_id, created_at, updated_at, party_id, entry_type, amount_paise, business_date, device_id, occurred_at)
       VALUES ('${entryId}', '${businessId}', '${shopId}', ${now}, ${now}, '${partyId}', 'bill_credit', ${idx * 100_000}, '${oldDate}', '${deviceId}', ${now + idx});`,
      `INSERT INTO party_balance (id, business_id, shop_id, created_at, updated_at, party_id, balance_paise)
       VALUES ('bal-${partyId}', '${businessId}', '${shopId}', ${now}, ${now}, '${partyId}', ${idx * 100_000});`,
    );
  }

  // Withdraw marketing consent for party 1 (Sharma Builders): transactional reminders must still work!
  statements.push(
    `INSERT INTO consent_record (id, business_id, shop_id, created_at, updated_at, party_id, purpose, granted, source, recorded_at)
     VALUES ('consent-mkt-1', '${businessId}', '${shopId}', ${now}, ${now}, 'overdue-party-1', 'marketing', 0, 'party_page', ${now});`,
  );

  execFileSync("sqlite3", [dbPath], { input: statements.join("\n"), encoding: "utf8" });
}

/**
 * Feature 004 Quickstart 3 (T040):
 * 2-tap statement share with PDF + UPI link, 12 overdue parties Hindi reminder step-through
 * writing 12 reminder_log rows (including party with withdrawn marketing consent), and
 * template editor placeholder validation.
 */
test("statement share (2 taps), 12 overdue Hindi reminders, withdrawn marketing consent, and template editor", async () => {
  const { app, page, dataDir } = await launch();
  try {
    seedOverdueParties(dataDir, 12);

    // 1. Open Parties & Khata -> Sharma Builders -> Send statement (Tap 1) -> Send on WhatsApp (Tap 2).
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Settings$/ })
      .click();
    await page.getByTestId(SETTINGS_SCREEN_TEST_IDS.partiesTab).click();
    await page.getByRole("button", { name: "Sharma Builders" }).click();
    await expect(page.getByTestId(PARTY_PAGE_TEST_IDS.nameHeading)).toHaveText("Sharma Builders");

    await page.getByTestId(PARTY_PAGE_TEST_IDS.sendStatementButton).click();
    await expect(page.getByTestId(STATEMENT_SHARE_TEST_IDS.previewCard)).toBeVisible();
    await page.getByTestId(STATEMENT_SHARE_TEST_IDS.sendButton).click();
    await expect(page.getByTestId(STATEMENT_SHARE_TEST_IDS.sentBanner)).toContainText(
      "https://wa.me/919876541001?text=",
    );
    await expect(page.getByTestId(STATEMENT_SHARE_TEST_IDS.sentBanner)).toContainText(
      "upi%3A%2F%2F",
    );
    await page.getByTestId(STATEMENT_SHARE_TEST_IDS.closeButton).click();

    // Verify statement PDF exists in dataDir/statements/.
    const statementsDir = path.join(dataDir, "statements");
    expect(fs.readdirSync(statementsDir).some((file) => file.endsWith(".pdf"))).toBe(true);

    // 2. Back to PartyList -> Reminders view -> verify 12 overdue parties.
    await page.getByTestId(PARTY_PAGE_TEST_IDS.backButton).click();
    await page.getByTestId(PARTY_LIST_TEST_IDS.viewRemindersButton).click();
    await expect(page.getByTestId(REMINDERS_TEST_IDS.row)).toHaveCount(12);

    // 3. Pick Hindi template (reminder_hi) and step through all 12 parties with "Send & Next".
    await page.getByTestId(REMINDERS_TEST_IDS.templateSelect).click();
    await page.getByRole("option", { name: /reminder_hi/i }).click();
    await page.getByTestId(REMINDERS_TEST_IDS.startButton).click();

    for (let step = 0; step < 12; step += 1) {
      await expect(page.getByTestId(REMINDERS_TEST_IDS.stepCard)).toBeVisible();
      await page.getByTestId(REMINDERS_TEST_IDS.sendNextButton).click();
    }
    await expect(page.getByTestId(REMINDERS_TEST_IDS.doneBanner)).toContainText("12 / 12");

    // 4. Open Template editor -> verify unknown placeholder is rejected, valid body saves.
    await page.getByTestId(REMINDERS_TEST_IDS.editTemplatesButton).click();
    await expect(page.getByTestId(TEMPLATE_EDITOR_TEST_IDS.dialog)).toBeVisible();
    await page
      .getByTestId(TEMPLATE_EDITOR_TEST_IDS.bodyInput)
      .fill("Hi {name}, please pay {bad_token}");
    await page.getByTestId(TEMPLATE_EDITOR_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(TEMPLATE_EDITOR_TEST_IDS.errorMessage)).toContainText(
      "bad_token",
    );
    await page
      .getByTestId(TEMPLATE_EDITOR_TEST_IDS.bodyInput)
      .fill("Namaste {name}, pending {amount} at {shop_name}. {upi_id}");
    await page.getByTestId(TEMPLATE_EDITOR_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(TEMPLATE_EDITOR_TEST_IDS.errorMessage)).toBeHidden();
    await page.getByTestId(TEMPLATE_EDITOR_TEST_IDS.closeButton).click();
  } finally {
    await app.close();
  }

  // Verify 12 reminder rows + 1 statement row were logged in reminder_log.
  const reminderCount = execFileSync(
    "sqlite3",
    [
      path.join(dataDir, "shopos.sqlite"),
      "select count(*) from reminder_log where kind = 'reminder' and language = 'hi';",
    ],
    { encoding: "utf8" },
  ).trim();
  expect(Number(reminderCount)).toBe(12);

  const statementCount = execFileSync(
    "sqlite3",
    [
      path.join(dataDir, "shopos.sqlite"),
      "select count(*) from reminder_log where kind = 'statement';",
    ],
    { encoding: "utf8" },
  ).trim();
  expect(Number(statementCount)).toBe(1);
});
