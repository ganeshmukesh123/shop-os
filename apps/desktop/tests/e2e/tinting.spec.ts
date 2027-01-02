import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { forceQuit, launch, grantTransaction } from "./launch";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillActions/constants";
import { BILL_HEADER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillHeader/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../src/renderer/features/billing/BillLineRow/constants";
import { BILL_ROW_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/BillRow/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { CANCELLED_BANNER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/CancelledBanner/constants";
import { CANCEL_BILL_DIALOG_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/constants";
import { CANCEL_DIALOG_BUTTONS_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/CancelDialogButtons/constants";
import { CANCEL_REASON_FIELD_TEST_IDS } from "../../src/renderer/features/bills/BillsScreen/components/CancelBillDialog/CancelReasonField/constants";
import { CHOICE_LIST_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/ChoiceList/constants";
import { COLORANT_FINDER_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/ColorantFinder/constants";
import { COLORANT_LINES_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/ColorantLines/constants";
import { FORMULA_AREA_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/FormulaArea/constants";
import { FORMULA_PROBLEM_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/FormulaProblem/constants";
import { LABELLED_FIELD_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/LabelledField/constants";
import { MIX_PANEL_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/MixPanel/constants";
import { REPEAT_SHADES_TEST_IDS } from "../../src/renderer/features/billing/RepeatShades/constants";
import { SHADE_FINDER_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/ShadeFinder/constants";
import { SHADE_FORM_ACTIONS_TEST_IDS } from "../../src/renderer/features/billing/TintPicker/components/ShadeFormActions/constants";
import { TINT_DESK_TEST_IDS } from "../../src/renderer/features/billing/TintDesk/constants";
import { TINTED_NOTE_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillLinesTable/components/TintedNote/constants";

/**
 * Spec 002 T068, quickstart scenario 3 steps 1, 3, 4 and 5 on the built app. Setup (the Royale
 * base, Blue and Black colorants, the 4 L charge) goes through the app's own typed bridge, the
 * same window.shopos the screens use. SC-003 is timed from the search to the saved bill.
 */
const SC_003_LIMIT_MS = 90 * 1000;
const PAINT = {
  petroleumClass: "B",
  tradeLabel: null,
  warrantyMonths: null,
  isSerialTracked: false,
} as const;

async function setUpPaintShop(page: Page) {
  await page.evaluate(async (paint) => {
    const api = window.shopos;
    const can = (base_type: string, pack_size: string, declaredQtyMilli: number) => ({
      ...paint,
      axes: { base_type, pack_size },
      baseUom: "pcs",
      allowDecimal: false,
      sellingPricePaise: 145_000,
      openingQtyMilli: 10_000,
      declaredQtyMilli,
      declaredUom: "litre",
      sealedPackOnly: true,
    });
    const colorant = {
      ...paint,
      axes: {},
      baseUom: "ml",
      allowDecimal: true,
      sellingPricePaise: 300,
      openingQtyMilli: 1_000_000,
      declaredQtyMilli: 1_000_000,
      declaredUom: "ml",
      sealedPackOnly: false,
    };
    await api["families.create"]({
      family: {
        name: "Royale",
        kind: "base_paint",
        spec: {},
        axisKeys: ["base_type", "pack_size"],
      },
      variants: [can("Pastel", "4 L", 4_000), can("White", "1 L", 1_000)],
    });
    for (const name of ["Blue", "Black"]) {
      await api["families.create"]({
        family: { name, kind: "colorant", spec: {}, axisKeys: [] },
        variants: [colorant],
      });
    }
    await api["tint.charges.save"]({
      rules: [{ declaredQtyMilli: 4_000, declaredUom: "litre", chargePaise: 6_000 }],
    });
  }, PAINT);
}

async function startTintedBill(page: Page, can: string) {
  await page
    .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
    .or(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton))
    .filter({ hasText: /^New bill/ })
    .last()
    .click();
  await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.customerNameInput).fill("Sharma");
  await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("royale");
  await page
    .getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption)
    .filter({ hasText: /Royale/ })
    .click();
  await page.getByTestId(TINT_DESK_TEST_IDS.mixByFormulaButton).click();
  await page
    .getByTestId(CHOICE_LIST_TEST_IDS.choiceOption)
    .and(page.getByRole("radio", { name: can }))
    .click();
}

async function makeCustomShade(page: Page, name: string, colorants: [string, string][]) {
  await page
    .getByTestId(FORMULA_AREA_TEST_IDS.customShadeButton)
    .or(page.getByTestId(FORMULA_PROBLEM_TEST_IDS.customShadeButton))
    .click();
  await page
    .getByTestId(LABELLED_FIELD_TEST_IDS.input)
    .and(page.getByLabel("Shade name"))
    .fill(name);
  for (const [colorant, ml] of colorants) {
    await page
      .getByTestId(LABELLED_FIELD_TEST_IDS.input)
      .and(page.getByLabel("Find a colorant"))
      .fill(colorant);
    await page
      .getByTestId(COLORANT_FINDER_TEST_IDS.addColorantButton)
      .and(page.getByRole("button", { name: `Add: ${colorant}` }))
      .click();
    await page
      .getByTestId(COLORANT_LINES_TEST_IDS.mlInput)
      .and(page.getByLabel(`ml of ${colorant}`))
      .fill(ml);
  }
  await page.getByTestId(SHADE_FORM_ACTIONS_TEST_IDS.saveShadeButton).click();
}

async function saveBill(page: Page): Promise<string> {
  await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
  const saved = page
    .getByTestId(BILL_HEADER_TEST_IDS.titleHeading)
    .filter({ hasText: /Bill saved: / });
  await expect(saved).toBeVisible();
  return (await saved.textContent())!.match(/\S+$/)![0];
}

test("tinting: bill Sky Blue, a custom shade, same as last time, and cancel", async () => {
  const { app, page, dataDir } = await launch();
  grantTransaction(dataDir, "bill.cancel");
  let firstBill = "";
  try {
    await setUpPaintShop(page);

    // Step 1: Sky Blue in Pastel 4 L for Sharma (made at the counter: the library starts empty)
    const started = Date.now();
    await startTintedBill(page, "Royale Pastel 4 L");
    await makeCustomShade(page, "Sky Blue", [
      ["Blue", "12.5"],
      ["Black", "0.75"],
    ]);
    await expect(
      page.getByTestId(MIX_PANEL_TEST_IDS.colorantText).filter({ hasText: "Blue 12.5 ml" }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId(MIX_PANEL_TEST_IDS.priceText)
        .filter({ hasText: "₹1,450.00 + tint ₹60.00 = ₹1,510.00" }),
    ).toBeVisible();
    await page.getByTestId(MIX_PANEL_TEST_IDS.addToBillButton).click();
    firstBill = await saveBill(page);
    const billMs = Date.now() - started;
    console.log(`SC-003: tinted can billed in ${billMs} ms of screen time`);
    expect(billMs).toBeLessThan(SC_003_LIMIT_MS);
    await expect(
      page
        .getByTestId(TINTED_NOTE_TEST_IDS.nonReturnableBadge)
        .filter({ hasText: "Non-returnable (tinted)" })
        .first(),
    ).toBeVisible();

    // Step 3: White 1 L has no Sky Blue formula; a custom shade with 5 ml Blue
    await startTintedBill(page, "Royale White 1 L");
    await page.getByTestId(SHADE_FINDER_TEST_IDS.searchInput).fill("sky");
    await page
      .getByTestId(CHOICE_LIST_TEST_IDS.choiceOption)
      .and(page.getByRole("radio", { name: /Sky Blue/ }))
      .click();
    await expect(
      page
        .getByTestId(FORMULA_PROBLEM_TEST_IDS.problemMessage)
        .filter({ hasText: "No formula for this pack" }),
    ).toBeVisible();
    await makeCustomShade(page, "Sharma white", [["Blue", "5"]]);
    await page.getByTestId(MIX_PANEL_TEST_IDS.addToBillButton).click();
    await saveBill(page);

    // Step 4: Sharma's shades are listed; one tap adds the saved Sky Blue mix
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .or(page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton))
      .filter({ hasText: /^New bill/ })
      .last()
      .click();
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.customerNameInput).fill("Sharma");
    await page
      .getByTestId(REPEAT_SHADES_TEST_IDS.shadeButton)
      .filter({ hasText: /Sky Blue, Royale Pastel 4 L/ })
      .click();
    await expect(
      page
        .getByTestId(BILL_LINE_ROW_TEST_IDS.tintText)
        .filter({ hasText: "Sky Blue: Blue 12.5 ml, Black 0.75 ml" }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId(REPEAT_SHADES_TEST_IDS.shadeButton)
        .filter({ hasText: /Sharma white, Royale White 1 L/ }),
    ).toBeVisible();

    // Step 5: cancel the first tinted bill
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Bills/ })
      .click();
    await page
      .getByTestId(BILL_ROW_TEST_IDS.openButton)
      .filter({ hasText: new RegExp(`${firstBill.slice(-6)}$`) })
      .click();
    await page.getByTestId(BILL_ACTIONS_TEST_IDS.cancelBillButton).click();
    await page.getByTestId(CANCEL_REASON_FIELD_TEST_IDS.reasonInput).fill("Wrong shade");
    await page
      .getByTestId(CANCEL_BILL_DIALOG_TEST_IDS.dialog)
      .getByTestId(CANCEL_DIALOG_BUTTONS_TEST_IDS.cancelBillButton)
      .click();
    await expect(
      page
        .getByTestId(CANCELLED_BANNER_TEST_IDS.cancelledMessage)
        .filter({ hasText: /Reason: Wrong shade\./ }),
    ).toBeVisible();
  } finally {
    await forceQuit(app);
  }

  // Bills 1 (cancelled) and 2 stand: Pastel back to 10, White 9, Blue 1000 - 5 ml, Black 1000 ml
  const queryDatabase = (sql: string) =>
    execFileSync("sqlite3", ["-cmd", ".timeout 5000", path.join(dataDir, "shopos.sqlite"), sql])
      .toString()
      .trim();
  expect(
    queryDatabase(
      "select group_concat(display_name || '=' || stock_milli, ',') from (select display_name, stock_milli from item_variant where display_name in ('Royale Pastel 4 L', 'Royale White 1 L', 'Blue', 'Black') order by display_name)",
    ),
  ).toBe("Black=1000000,Blue=995000,Royale Pastel 4 L=10000,Royale White 1 L=9000");
  expect(queryDatabase("select count(*) from bill_line where is_returnable = 0")).toBe("2");
});
