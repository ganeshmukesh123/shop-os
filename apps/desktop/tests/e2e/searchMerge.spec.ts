import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { addItem, forceQuit, launch } from "./launch";
import { ADD_ENTRY_TEST_IDS } from "../../src/renderer/features/items/ItemNamesPanel/components/AddEntry/constants";
import { APP_TEST_IDS } from "../../src/renderer/app/App/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillActions/constants";
import { BILL_HEADER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillHeader/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { CODE_MESSAGES_TEST_IDS } from "../../src/renderer/features/items/ItemNamesPanel/components/CodeMessages/constants";
import { DATA_ISSUES_BUTTON_TEST_IDS } from "../../src/renderer/features/items/DataIssues/constants";
import { ISSUE_TABLE_TEST_IDS } from "../../src/renderer/features/items/DataIssues/components/IssueTable/constants";
import { ITEMS_SCREEN_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/constants";
import { ITEM_NAMES_PANEL_TEST_IDS } from "../../src/renderer/features/items/ItemNamesPanel/constants";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemRowActions/constants";
import { MERGE_DIALOG_TEST_IDS } from "../../src/renderer/features/items/MergeDialog/constants";
import { MERGE_LOG_BUTTON_TEST_IDS } from "../../src/renderer/features/items/MergeLog/constants";
import { MERGE_PREVIEW_TEST_IDS } from "../../src/renderer/features/items/MergeDialog/components/MergePreview/constants";
import { REASON_FIELD_TEST_IDS } from "../../src/renderer/features/items/MergeDialog/components/ReasonField/constants";
import { REVERSE_CELL_TEST_IDS } from "../../src/renderer/features/items/MergeLog/components/ReverseCell/constants";
import { SURVIVOR_PICKER_TEST_IDS } from "../../src/renderer/features/items/MergeDialog/components/SurvivorPicker/constants";

/**
 * Spec 002 quickstart scenario 2 (T053): search by other names and typos, most-sold first, the
 * duplicate warning, a shared barcode, and a merge that is reversed. SC-002's 50,000-variant timing
 * is the integration benchmark (searchBenchmark.test.ts); here each search is timed on the screen.
 */
const SEARCH_LIMIT_MS = 1_000;

const itemRow = (page: Page, name: string) =>
  page.getByTestId(ITEMS_SCREEN_TEST_IDS.itemRow).filter({
    has: page.getByTestId(ITEMS_SCREEN_TEST_IDS.nameRowHeader).getByText(name, { exact: true }),
  });

async function openRowAction(page: Page, item: string, action: string) {
  await page
    .getByTestId(APP_TEST_IDS.navButton)
    .filter({ hasText: /^Items/ })
    .click();
  await itemRow(page, item)
    .getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.actionButton)
    .filter({ hasText: new RegExp(`^${action}$`) })
    .click();
}

async function sell(page: Page, query: string, option: RegExp) {
  await page
    .getByTestId(APP_TEST_IDS.navButton)
    .or(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton))
    .filter({ hasText: /^New bill/ })
    .last()
    .click(); // after a save, the saved bill's own button
  await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill(query);
  await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).filter({ hasText: option }).click();
  await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
  await expect(
    page.getByTestId(BILL_HEADER_TEST_IDS.titleHeading).filter({ hasText: /Bill saved/ }),
  ).toBeVisible();
}

test("search: other names, typos and most-sold first", async () => {
  const { app, page } = await launch();
  try {
    await addItem(page, { name: "Elbow 1 in", price: "45", qty: "20" });
    await addItem(page, { name: "Elbow 1 in grey", price: "50", qty: "20" });
    await openRowAction(page, "Elbow 1 in", "Names and codes");
    for (const name of ["bend", "कोहनी"]) {
      await page
        .getByTestId(ADD_ENTRY_TEST_IDS.input)
        .and(page.getByLabel("New search name"))
        .fill(name);
      await page
        .getByTestId(ADD_ENTRY_TEST_IDS.addButton)
        .filter({ hasText: /^Add name$/ })
        .click();
    }
    await page.getByTestId(ITEM_NAMES_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByRole("dialog")).toBeHidden();

    // Step 1: found by each name and by a typo
    await page
      .getByTestId(APP_TEST_IDS.navButton)
      .filter({ hasText: /^New bill/ })
      .click();
    for (const query of ["bend", "कोहनी", "elbo", "elbwo"]) {
      const started = Date.now();
      await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill(query);
      await expect(
        page
          .getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption)
          .filter({ hasText: /Elbow 1 in/ })
          .first(),
      ).toBeVisible();
      const searchMs = Date.now() - started;
      console.log(`SC-002: "${query}" found on screen in ${searchMs} ms`);
      expect(searchMs).toBeLessThan(SEARCH_LIMIT_MS);
    }
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("");

    // Step 2: sell the grey one 3 times; it then ranks first
    for (let sale = 0; sale < 3; sale += 1) {
      await sell(page, "grey", /Elbow 1 in grey/);
    }
    await page
      .getByTestId(APP_TEST_IDS.navButton)
      .or(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton))
      .filter({ hasText: /^New bill/ })
      .last()
      .click();
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("elbow");
    await expect(page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption).first()).toContainText(
      "Elbow 1 in grey",
    );
  } finally {
    await forceQuit(app);
  }
});

test("duplicates, a shared barcode, and a merge that is reversed", async () => {
  const { app, page, dataDir } = await launch();
  try {
    // Step 4: one code on two items opens a chooser and one data issue
    await addItem(page, { name: "Tape red", price: "20", qty: "5" });
    await addItem(page, { name: "Tape blue", price: "20", qty: "5" });
    for (const tape of ["Tape red", "Tape blue"]) {
      await openRowAction(page, tape, "Names and codes");
      await page
        .getByTestId(ADD_ENTRY_TEST_IDS.input)
        .and(page.getByLabel("New barcode"))
        .fill("8901234567890");
      await page
        .getByTestId(ADD_ENTRY_TEST_IDS.addButton)
        .filter({ hasText: /^Add code$/ })
        .click();
      await page.getByTestId(ITEM_NAMES_PANEL_TEST_IDS.saveButton).click();
    }
    await expect(
      page
        .getByTestId(CODE_MESSAGES_TEST_IDS.sharedMessage)
        .filter({ hasText: /8901234567890 is also on Tape red/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page
      .getByTestId(APP_TEST_IDS.navButton)
      .filter({ hasText: /^New bill/ })
      .click();
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("8901234567890");
    await page.keyboard.press("Enter");
    const chooser = page.getByRole("dialog", {
      name: "Code 8901234567890 is on more than one item",
    });
    await chooser.getByRole("button", { name: /Tape blue/ }).click();
    await expect(page.getByRole("row", { name: /Tape blue/ })).toHaveCount(1);
    await page
      .getByTestId(APP_TEST_IDS.navButton)
      .filter({ hasText: /^Items/ })
      .click();
    await page.getByTestId(DATA_ISSUES_BUTTON_TEST_IDS.openButton).click();
    await expect(
      page.getByTestId(ISSUE_TABLE_TEST_IDS.kindRowHeader).filter({ hasText: "Shared barcode" }),
    ).toHaveCount(1);
    await page.keyboard.press("Escape");

    // Step 5: B (4, one sold) into A (10); then reverse it
    await addItem(page, { name: "Pipe A", price: "120", qty: "10" });
    await addItem(page, { name: "Pipe B", price: "120", qty: "4" });
    await sell(page, "Pipe B", /Pipe B/);
    await openRowAction(page, "Pipe B", "Merge");
    await page.getByTestId(SURVIVOR_PICKER_TEST_IDS.searchInput).fill("Pipe A");
    await page
      .getByTestId(SURVIVOR_PICKER_TEST_IDS.itemOption)
      .and(page.getByRole("radio", { name: "Pipe A" }))
      .click();
    await expect(
      page
        .getByTestId(MERGE_PREVIEW_TEST_IDS.movesText)
        .filter({ hasText: "3 pcs move to Pipe A, which will then have 13 pcs." }),
    ).toBeVisible();
    await page.getByTestId(REASON_FIELD_TEST_IDS.reasonInput).fill("Entered twice");
    await page.getByTestId(MERGE_DIALOG_TEST_IDS.mergeButton).last().click();
    await expect(itemRow(page, "Pipe A")).toContainText("13");

    await page.getByTestId(MERGE_LOG_BUTTON_TEST_IDS.openButton).click();
    const merge = page.getByRole("row", { name: /Pipe B into Pipe A/ });
    await expect(merge).toContainText("30 days left");
    await merge.getByTestId(REVERSE_CELL_TEST_IDS.reverseButton).click();
    await merge.getByTestId(REVERSE_CELL_TEST_IDS.reasonInput).fill("Merged by mistake");
    await merge.getByTestId(REVERSE_CELL_TEST_IDS.confirmReverseButton).click();
    await expect(merge).toContainText("Reversed");
    await page.keyboard.press("Escape");
    await expect(itemRow(page, "Pipe A")).toContainText("10");
    await expect(itemRow(page, "Pipe B")).toContainText("3");
  } finally {
    await forceQuit(app);
  }

  // SC-006: nothing saved changed; B's sale still points at B, and both are active again
  const queryDatabase = (sql: string) =>
    execFileSync("sqlite3", ["-cmd", ".timeout 5000", path.join(dataDir, "shopos.sqlite"), sql])
      .toString()
      .trim();
  expect(
    queryDatabase(
      "select v.display_name from bill_line l join item_variant v on v.id = l.variant_id where v.display_name like 'Pipe%'",
    ),
  ).toBe("Pipe B");
  expect(
    queryDatabase(
      "select group_concat(display_name || ':' || is_active || ':' || coalesce(merged_into_id, '-'), ',') from (select * from item_variant where display_name like 'Pipe%' order by display_name)",
    ),
  ).toBe("Pipe A:1:-,Pipe B:1:-");
  expect(
    queryDatabase(
      "select group_concat(action, ',') from (select action from item_merge_log order by rowid)",
    ),
  ).toBe("merge,reverse");
});
