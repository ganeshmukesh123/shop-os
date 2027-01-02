import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../src/renderer/features/billing/BillLineRow/constants";
import { CUSTOMER_PICKER_TEST_IDS } from "../../src/renderer/features/billing/CustomerPicker/constants";
import { HELD_BILLS_TEST_IDS } from "../../src/renderer/features/billing/HeldBills/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { NEW_BILL_SCREEN_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/constants";
import { TOAST_TEST_IDS } from "../../src/renderer/shared/components/Toast/constants";
import { addItem, launch } from "./launch";

function seedPricingData(dataDir: string): void {
  const dbPath = path.join(dataDir, "shopos.sqlite");
  const script = `
    const Database = require("better-sqlite3");
    const crypto = require("node:crypto");
    const db = new Database(process.argv[1]);
    const ctx = db.prepare("SELECT business_id, shop_id FROM shop_profile LIMIT 1").get();
    const pipe = db.prepare("SELECT id FROM item_variant WHERE display_name = 'PVC Pipe 1 in' LIMIT 1").get();
    const paint = db.prepare("SELECT id FROM item_variant WHERE display_name = 'Sealed Paint 1 L' LIMIT 1").get();
    const contractorTier = db.prepare("SELECT id FROM price_tier WHERE code = 'contractor' LIMIT 1").get();
    const now = Date.now();

    // Mark Sealed Paint 1 L as sealed pack (whole numbers only)
    db.prepare("UPDATE item_variant SET sealed_pack_only = 1, allow_decimal = 0 WHERE id = ?").run(paint.id);

    // Contractor tier price for PVC Pipe 1 in = ₹110 (11000 paise)
    db.prepare(
      "INSERT INTO item_price (id, business_id, shop_id, created_at, updated_at, variant_id, tier_id, price_paise) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(crypto.randomUUID(), ctx.business_id, ctx.shop_id, now, now, pipe.id, contractorTier.id, 11000);

    // Two contractor parties: "Walkin Contractor" (uses tier ₹110) and "Sharma Builders" (party price ₹105)
    const walkinId = crypto.randomUUID();
    const sharmaId = crypto.randomUUID();
    const insertParty = db.prepare(
      "INSERT INTO party (id, business_id, shop_id, created_at, updated_at, party_type, name, price_tier_id, is_active) VALUES (?, ?, ?, ?, ?, 'contractor', ?, ?, 1)"
    );
    insertParty.run(walkinId, ctx.business_id, ctx.shop_id, now, now, "Walkin Contractor", contractorTier.id);
    insertParty.run(sharmaId, ctx.business_id, ctx.shop_id, now, now, "Sharma Builders", contractorTier.id);

    const insertPhone = db.prepare(
      "INSERT INTO party_phone (id, business_id, shop_id, created_at, updated_at, party_id, phone, is_primary) VALUES (?, ?, ?, ?, ?, ?, ?, 1)"
    );
    insertPhone.run(crypto.randomUUID(), ctx.business_id, ctx.shop_id, now, now, walkinId, "9800000001");
    insertPhone.run(crypto.randomUUID(), ctx.business_id, ctx.shop_id, now, now, sharmaId, "9876543210");

    // Party-specific price for Sharma Builders on PVC Pipe 1 in = ₹105 (10500 paise)
    db.prepare(
      "INSERT INTO party_price (id, business_id, shop_id, created_at, updated_at, party_id, variant_id, price_paise) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(crypto.randomUUID(), ctx.business_id, ctx.shop_id, now, now, sharmaId, pipe.id, 10500);

    db.close();
  `;
  execFileSync(process.execPath, ["-e", script, dbPath], { stdio: "inherit" });
}

/**
 * Feature 003 Quickstart 1 (T031, SC-001):
 * Keyboard-only 5-line billing under 45s, tier repricing (₹120 -> ₹110 -> ₹105),
 * hold 10 bills (F3), 11th refused, recall (F4), and sealed pack decimal rejection.
 */
test("keyboard billing, tier/party repricing, held bills limit, and sealed-pack guard", async () => {
  const { app, page, dataDir } = await launch();
  try {
    // Seed 6 items
    await addItem(page, { name: "PVC Pipe 1 in", price: "120", qty: "50" });
    await addItem(page, { name: "Brass Tap 15mm", price: "250", qty: "30" });
    await addItem(page, { name: "Cement Glue 500ml", price: "85", qty: "40" });
    await addItem(page, { name: "Teflon Tape Roll", price: "25", qty: "100" });
    await addItem(page, { name: "PVC Elbow 1 in", price: "40", qty: "80" });
    await addItem(page, { name: "Sealed Paint 1 L", price: "450", qty: "20" });
    seedPricingData(dataDir);

    // Navigate to New bill and verify search box gets focus
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^New bill$/ })
      .click();
    const searchInput = page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput);
    await expect(searchInput).toBeFocused();

    // Time 5-line keyboard-only entry (SC-001 <= 45s)
    const startTimeMs = Date.now();
    for (const queryText of ["pip 1", "brass", "cement", "teflon", "elbow"]) {
      await expect(searchInput).toBeFocused();
      await searchInput.fill(queryText);
      await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
      await page.keyboard.press("Enter");
    }
    const elapsedMs = Date.now() - startTimeMs;
    console.log(`[SC-001] 5-line keyboard billing took ${elapsedMs} ms`);
    expect(elapsedMs).toBeLessThan(45_000);
    await expect(page.getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput)).toHaveCount(5);
    await expect(page.getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput).first()).toHaveValue("120.00");

    // F7 -> pick Walkin Contractor -> pipe reprices ₹120 -> ₹110
    await page.keyboard.press("F7");
    await expect(page.getByTestId(CUSTOMER_PICKER_TEST_IDS.dialog)).toBeVisible();
    await page
      .getByTestId(CUSTOMER_PICKER_TEST_IDS.partyRow)
      .filter({ hasText: "Walkin Contractor" })
      .click();
    await expect(page.getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput).first()).toHaveValue("110.00");

    // F7 -> pick Sharma Builders -> pipe reprices ₹110 -> ₹105 (party price beats tier)
    await page.keyboard.press("F7");
    await page
      .getByTestId(CUSTOMER_PICKER_TEST_IDS.partyRow)
      .filter({ hasText: "Sharma Builders" })
      .click();
    await expect(page.getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput).first()).toHaveValue("105.00");

    // Hold 10 bills (F3); 11th is refused with "A counter can hold at most 10 bills"
    await page.keyboard.press("F3"); // holds bill #1
    await expect(page.getByTestId(NEW_BILL_SCREEN_TEST_IDS.recallButton)).toContainText("Held (1)");

    for (let heldIndex = 2; heldIndex <= 10; heldIndex += 1) {
      await searchInput.fill("teflon");
      await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
      await page.keyboard.press("Enter");
      await expect(page.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)).toHaveCount(1);
      await page.keyboard.press("F3");
      await expect(page.getByTestId(NEW_BILL_SCREEN_TEST_IDS.recallButton)).toContainText(
        `Held (${heldIndex})`,
      );
    }

    // Try holding an 11th bill
    await searchInput.fill("teflon");
    await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
    await page.keyboard.press("Enter");
    await page.keyboard.press("F3");
    await expect(page.getByTestId(TOAST_TEST_IDS.message).last()).toContainText(
      "A counter can hold at most 10 bills",
    );

    // Clear current bill and recall one via F4
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.clearButton).click();
    await page.keyboard.press("F4");
    await expect(page.getByTestId(HELD_BILLS_TEST_IDS.dialog)).toBeVisible();
    await page.getByTestId(HELD_BILLS_TEST_IDS.recallButton).first().click();
    await expect(page.getByTestId(NEW_BILL_SCREEN_TEST_IDS.recallButton)).toContainText("Held (9)");

    // Sealed paint pack rejects decimal 2.5
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.clearButton).click();
    await searchInput.fill("sealed paint");
    await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toBeVisible();
    await page.keyboard.press("Enter");
    await page.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput).first().fill("2.5");
    await expect(page.getByTestId(BILL_LINE_ROW_TEST_IDS.errorMessage)).toContainText(
      "whole numbers only",
    );
  } finally {
    await app.close();
  }
});
