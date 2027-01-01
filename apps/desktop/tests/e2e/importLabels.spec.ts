import fs from "node:fs";
import path from "node:path";
import { expect, test, type ElectronApplication, type Page } from "@playwright/test";
import { chooseItemsTool } from "./itemsTools";
import { forceQuit, launch } from "./launch";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { IMPORT_ACTIONS_TEST_IDS } from "../../src/renderer/features/import/ImportPreview/components/ImportActions/constants";
import { IMPORT_SOURCE_TEST_IDS } from "../../src/renderer/features/import/ImportPreview/components/ImportSource/constants";
import { ITEM_CHOOSER_TEST_IDS } from "../../src/renderer/features/labels/LabelPrint/components/ItemChooser/constants";
import { LABEL_ACTIONS_TEST_IDS } from "../../src/renderer/features/labels/LabelPrint/components/LabelActions/constants";
import { PREVIEW_RESULT_TEST_IDS } from "../../src/renderer/features/import/ImportPreview/components/PreviewResult/constants";
import { PREVIEW_TABLE_TEST_IDS } from "../../src/renderer/features/import/ImportPreview/components/PreviewTable/constants";
import { TOAST_TEST_IDS } from "../../src/renderer/shared/components/Toast/constants";

/**
 * Spec 002 T082, quickstart scenario 4 steps 2, 3 and 5 on the built app. Native file dialogs
 * are answered in the main process (a test cannot click them); the screens do everything else.
 * SC-005 times the 3,000-row preview. Scanning printed labels with a USB scanner is manual.
 */
const SC_005_LIMIT_MS = 30 * 1000;
const FAMILIES = Array.from(
  { length: 25 },
  (_unused, index) => `Gen Pipe ${String.fromCharCode(65 + index)}`,
);
const SIZES = Array.from({ length: 119 }, (_unused, index) => `${index + 1} mm`);

/** 2,975 good rows, 5 rows like items the shop has, and 20 rows with no unit: 3,000 in all. */
function itemFile(dataDir: string): string {
  const good = FAMILIES.flatMap((family) => SIZES.map((size) => `${family},${size},pcs,100,10`));
  const likeExisting = [1, 2, 3, 4, 5].map((size) => `Tap,${size},pcs,80,5`);
  const bad = Array.from({ length: 20 }, (_unused, index) => `Bad ${index + 1},1 mm,,10,1`);
  const filePath = path.join(dataDir, "items.csv");
  fs.writeFileSync(
    filePath,
    ["Family,Size,Unit,Price,Opening stock", ...good, ...likeExisting, ...bad].join("\n"),
  );
  return filePath;
}

function shadeFile(dataDir: string): string {
  const filePath = path.join(dataDir, "shades.csv");
  fs.writeFileSync(
    filePath,
    [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,12.5",
      "RR-02,Rose,Royale,Pastel,4 L,Red,8",
      "GG-03,Grey,Royale,Deep,4 L,Blue,1",
    ].join("\n"),
  );
  return filePath;
}

/** The next open or save dialog answers with this path. */
const answerDialogs = (app: ElectronApplication, filePath: string) =>
  app.evaluate(({ dialog }, chosenPath) => {
    dialog.showOpenDialog = (async () => ({
      canceled: false,
      filePaths: [chosenPath],
    })) as typeof dialog.showOpenDialog;
    dialog.showSaveDialog = (async () => ({
      canceled: false,
      filePath: chosenPath,
    })) as typeof dialog.showSaveDialog;
  }, filePath);

async function setUpShop(page: Page) {
  await page.evaluate(async () => {
    const api = window.shopos;
    for (const size of [1, 2, 3, 4, 5]) {
      await api["items.create"]({
        name: `Tap ${size}`,
        unit: "pcs",
        pricePaise: 8_000,
        openingQtyMilli: 0,
      });
    }
    const paint = {
      petroleumClass: "B" as const,
      tradeLabel: null,
      warrantyMonths: null,
      isSerialTracked: false,
    };
    // A shade takes its base paint's brand, so Royale needs one (owner decision C, #277)
    const brand = await api["catalogue.brands.save"]({ name: "Asian Paints" });
    await api["families.create"]({
      family: {
        name: "Royale",
        kind: "base_paint",
        brandId: brand.ok ? brand.data.brand.id : null,
        spec: {},
        axisKeys: ["base_type", "pack_size"],
      },
      variants: [
        {
          ...paint,
          axes: { base_type: "Pastel", pack_size: "4 L" },
          baseUom: "pcs",
          allowDecimal: false,
          sellingPricePaise: 145_000,
          openingQtyMilli: 0,
          declaredQtyMilli: 4_000,
          declaredUom: "litre",
          sealedPackOnly: true,
        },
      ],
    });
    await api["families.create"]({
      family: { name: "Blue", kind: "colorant", spec: {}, axisKeys: [] },
      variants: [
        {
          ...paint,
          axes: {},
          baseUom: "ml",
          allowDecimal: true,
          sellingPricePaise: 300,
          openingQtyMilli: 0,
          declaredQtyMilli: 1_000_000,
          declaredUom: "ml",
          sealedPackOnly: false,
        },
      ],
    });
  });
}

test("import 3,000 items, print their labels, and import a shade file", async () => {
  test.setTimeout(120_000);
  const { app, page, dataDir } = await launch();
  try {
    await setUpShop(page);
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Items/ })
      .click();

    // Step 2: 3,000 rows, 20 with errors, 5 like items the shop has (start unticked per spec 020 US6); 2,975 saved
    await answerDialogs(app, itemFile(dataDir));
    await chooseItemsTool(page, "Import");
    const started = Date.now();
    await page.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton).click();
    await expect(
      page
        .getByTestId(PREVIEW_RESULT_TEST_IDS.readyText)
        .filter({ hasText: "2980 rows ready to save" }),
    ).toBeVisible({
      timeout: SC_005_LIMIT_MS,
    });
    const previewMs = Date.now() - started;
    console.log(`SC-005: 3,000-row preview in ${previewMs} ms`);
    expect(previewMs).toBeLessThan(SC_005_LIMIT_MS);
    await expect(page.getByRole("rowheader", { name: /^\d+$/ })).toHaveCount(20);
    await expect(page.getByText(/looks like Tap/)).toHaveCount(5);
    await expect(page.getByTestId(PREVIEW_TABLE_TEST_IDS.pageSummaryText)).toContainText(
      "1–50 of 2980",
    );
    await expect(page.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton)).toBeDisabled();
    await page.getByTestId(PREVIEW_RESULT_TEST_IDS.leaveOutErrorsCheckbox).click();
    await page.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton).click();
    await expect(
      page
        .getByTestId(TOAST_TEST_IDS.text)
        .filter({ hasText: "25 families and 2975 items added" })
        .first(),
    ).toBeVisible({
      timeout: 60_000,
    });

    // Step 3: barcode labels for 10 items, to one PDF
    const pdfPath = path.join(dataDir, "labels.pdf");
    await answerDialogs(app, pdfPath);
    await chooseItemsTool(page, "Labels");
    await page.getByTestId(ITEM_CHOOSER_TEST_IDS.searchInput).fill("Gen Pipe A");
    for (let pick = 0; pick < 10; pick += 1) {
      await page
        .getByRole("button", { name: /^Add: Gen Pipe A/ })
        .first()
        .click();
    }
    await expect(page.getByText("10 items chosen")).toBeVisible();
    await page.getByTestId(LABEL_ACTIONS_TEST_IDS.exportPdfButton).click();
    await expect(page.getByText(`Labels saved to ${pdfPath}`).first()).toBeVisible();
    expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe("%PDF");

    // Step 5: a shade file with 2 bad rows; nothing saved until confirmed
    await answerDialogs(app, shadeFile(dataDir));
    await chooseItemsTool(page, "Import");
    await page.getByTestId(IMPORT_SOURCE_TEST_IDS.shadesOption).click();
    await page.getByTestId(IMPORT_SOURCE_TEST_IDS.chooseFileButton).click();
    await expect(
      page
        .getByTestId(PREVIEW_RESULT_TEST_IDS.readyText)
        .filter({ hasText: "1 shades ready to save" }),
    ).toBeVisible();
    await expect(page.getByText(/Colorant "Red" is not one of the shop's colorants/)).toBeVisible();
    await expect(page.getByText("Royale has no Deep 4 L can")).toBeVisible();
    expect(
      await page.evaluate(async () => window.shopos["tint.shades.search"]({ query: "" })),
    ).toEqual({ ok: true, data: { shades: [] } });
    await page.getByTestId(PREVIEW_RESULT_TEST_IDS.leaveOutErrorsCheckbox).click();
    await page.getByTestId(IMPORT_ACTIONS_TEST_IDS.confirmImportButton).click();
    await expect(
      page
        .getByTestId(TOAST_TEST_IDS.text)
        .filter({ hasText: "1 shades and 1 formulas added" })
        .first(),
    ).toBeVisible();
  } finally {
    await forceQuit(app);
  }
});
