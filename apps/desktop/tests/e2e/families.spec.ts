import { expect, test, type Page } from "@playwright/test";
import { chooseItemsTool } from "./itemsTools";
import { forceQuit, launch } from "./launch";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { ITEM_LIST_TOOLBAR_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemListToolbar/constants";
import { AXIS_PICKER_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/components/AxisPicker/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../src/renderer/features/billing/BillLineRow/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { FAMILY_FORM_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/constants";
import { FAMILY_HEADER_FIELDS_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/components/FamilyHeaderFields/constants";
import { GRID_CELL_TEST_IDS } from "../../src/renderer/features/billing/VariantGrid/components/GridCell/constants";
import { GRID_TABLE_TEST_IDS } from "../../src/renderer/features/billing/VariantGrid/components/GridTable/constants";
import { PREVIEW_ROW_TEST_IDS } from "../../src/renderer/features/items/VariantPreview/components/PreviewRow/constants";

/**
 * Spec 002 quickstart scenario 1, steps 1 to 3 (T040): create "PVC Pipe Supreme" with 3 sizes x
 * 2 classes, untick "1 in x 4 kg", save; then on a new bill find the family and add
 * "0.75 in x 6 kg" from its grid with the arrow keys and Enter. SC-001 is timed (under 2 minutes):
 * this measures the screens' own speed, not a person typing.
 */
const SIZES = ["0.5 in", "0.75 in", "1 in"];
const CLASSES = ["4 kg", "6 kg"];
const KEPT = SIZES.flatMap((size) => CLASSES.map((pipeClass) => `${size} ${pipeClass}`)).filter(
  (combination) => combination !== "1 in 4 kg",
);
const SC_001_LIMIT_MS = 2 * 60 * 1000;

test("families: create a family of 5 variants and bill one from its grid", async () => {
  const { app, page } = await launch();
  try {
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Items/ })
      .click();
    const started = Date.now();
    await chooseItemsTool(page, "New family");
    const form = page.getByTestId(FAMILY_FORM_TEST_IDS.dialog);
    await form.getByTestId(FAMILY_HEADER_FIELDS_TEST_IDS.familyNameInput).fill("PVC Pipe Supreme");
    await form
      .getByTestId(FAMILY_HEADER_FIELDS_TEST_IDS.select)
      .and(form.getByRole("combobox", { name: "Unit" }))
      .click();
    await page
      .getByTestId(FAMILY_HEADER_FIELDS_TEST_IDS.option)
      .filter({ hasText: "Pieces" })
      .click();
    await form
      .getByTestId(AXIS_PICKER_TEST_IDS.axisCheckbox)
      .and(form.getByRole("checkbox", { name: "Size", exact: true }))
      .click();
    await form
      .getByTestId(AXIS_PICKER_TEST_IDS.axisCheckbox)
      .and(form.getByRole("checkbox", { name: "Class", exact: true }))
      .click();
    await form
      .getByTestId(AXIS_PICKER_TEST_IDS.valuesInput)
      .and(form.getByLabel("Values for Size, separated by commas"))
      .fill(SIZES.join(", "));
    await form
      .getByTestId(AXIS_PICKER_TEST_IDS.valuesInput)
      .and(form.getByLabel("Values for Class, separated by commas"))
      .fill(CLASSES.join(", "));

    // Step 2: a fifth attribute is refused, with the reason
    for (const extra of ["Brand", "Length", "Colour"]) {
      await form
        .getByTestId(AXIS_PICKER_TEST_IDS.axisCheckbox)
        .and(form.getByRole("checkbox", { name: extra, exact: true }))
        .click();
    }
    await expect(
      form
        .getByTestId(AXIS_PICKER_TEST_IDS.limitMessage)
        .filter({ hasText: /at most 4 attributes/ }),
    ).toBeVisible();
    for (const extra of ["Brand", "Length"]) {
      await form
        .getByTestId(AXIS_PICKER_TEST_IDS.axisCheckbox)
        .and(form.getByRole("checkbox", { name: extra, exact: true }))
        .click();
    }

    await form.getByTestId(FAMILY_FORM_TEST_IDS.showCombinationsButton).click();
    await expect(form.getByTestId(PREVIEW_ROW_TEST_IDS.keepCheckbox)).toHaveCount(6);
    await form
      .getByTestId(PREVIEW_ROW_TEST_IDS.keepCheckbox)
      .and(form.getByRole("checkbox", { name: "Keep 1 in 4 kg" }))
      .click();
    for (const combination of KEPT) {
      await form
        .getByTestId(PREVIEW_ROW_TEST_IDS.input)
        .and(form.getByLabel(`Price (₹) for ${combination}`))
        .fill("120");
      await form
        .getByTestId(PREVIEW_ROW_TEST_IDS.input)
        .and(form.getByLabel(`Opening stock (pcs) for ${combination}`))
        .fill("10");
    }
    await form.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton).click();
    await expect(form).toBeHidden();
    const createMs = Date.now() - started;
    console.log(`SC-001: family with ${KEPT.length} variants created in ${createMs} ms`);
    expect(createMs).toBeLessThan(SC_001_LIMIT_MS);

    // Step 3: the bill search shows the family once; Enter opens the grid
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^New bill/ })
      .click();
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("supreme");
    await expect(
      page
        .getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption)
        .filter({ hasText: /PVC Pipe Supreme/ }),
    ).toHaveCount(1);
    await page.keyboard.press("Enter");
    const grid = page.getByRole("dialog", { name: "Choose from PVC Pipe Supreme" });
    await expect(
      grid.getByTestId(GRID_TABLE_TEST_IDS.rowHeader).filter({ hasText: "0.75 in" }),
    ).toBeVisible();
    await expect(
      grid.getByTestId(GRID_CELL_TEST_IDS.notStockedText).filter({ hasText: "Not stocked" }),
    ).toHaveCount(1);
    await grid
      .getByTestId(GRID_CELL_TEST_IDS.cellButton)
      .and(grid.getByRole("button", { name: /0\.5 in 4 kg/ }))
      .focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");

    await expect(grid).toBeHidden();
    await expect(
      page
        .getByTestId(BILL_LINE_ROW_TEST_IDS.nameCell)
        .filter({ hasText: /PVC Pipe Supreme 0\.75 in 6 kg/ }),
    ).toBeVisible();
  } finally {
    await forceQuit(app);
  }
});

/**
 * Spec 021 T035 (US3, research D7): the Items view is remembered on this computer. Two launches
 * on one data folder are a restart; local storage lives in that folder.
 */
test("the Items screen opens in the view it was left in, after a restart", async () => {
  const flatListOption = (page: Page) =>
    page
      .getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.viewOption)
      .and(page.getByRole("radio", { name: "Flat list" }));
  const openItems = (page: Page) =>
    page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Items/ })
      .click();

  const first = await launch();
  await openItems(first.page);
  await expect(flatListOption(first.page)).toHaveAttribute("aria-checked", "false");
  await flatListOption(first.page).click();
  await expect(flatListOption(first.page)).toHaveAttribute("aria-checked", "true");
  await first.app.close();

  const second = await launch(first.dataDir);
  try {
    await openItems(second.page);
    await expect(flatListOption(second.page)).toHaveAttribute("aria-checked", "true");
  } finally {
    await forceQuit(second.app);
  }
});
