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
import { FAMILY_GRID_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/FamilyGrid/constants";
import { FAMILY_ROW_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/FamilyRow/constants";
import { FAMILY_ATTRIBUTE_VALUES_TEST_IDS } from "../../src/renderer/features/items/EditFamilyDialog/components/FamilyAttributeValues/constants";
import { FAMILY_ITEMS_TABLE_TEST_IDS } from "../../src/renderer/features/items/EditFamilyDialog/components/FamilyItemsTable/constants";
import { EDIT_FAMILY_DIALOG_TEST_IDS } from "../../src/renderer/features/items/EditFamilyDialog/constants";
import { DIALOG_SCROLL_BODY_TEST_IDS } from "../../src/renderer/shared/components/DialogScrollBody/constants";
import { createFamilyOnScreen } from "./familyOnScreen";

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
const SC_003_LIMIT_MS = 2 * 60 * 1000;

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

/** Spec 021 T035 (US3, D7): two launches on one data folder remember the Items view. */
test("the Items screen opens in the view it was left in, after a restart", async () => {
  const flatOption = (page: Page) =>
    page
      .getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.viewOption)
      .and(page.getByRole("radio", { name: "Flat list" }));
  const openItems = (page: Page) =>
    page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^Items/ })
      .click();
  const first = await launch();
  try {
    await openItems(first.page);
    await expect(flatOption(first.page)).toHaveAttribute("aria-checked", "false");
    await flatOption(first.page).click();
    await expect(flatOption(first.page)).toHaveAttribute("aria-checked", "true");
  } finally {
    await first.app.close();
  }
  const second = await launch(first.dataDir);
  try {
    await openItems(second.page);
    await expect(flatOption(second.page)).toHaveAttribute("aria-checked", "true");
  } finally {
    await forceQuit(second.app);
  }
});

/**
 * Spec 021 T054 (US4, SC-003): Edit family changes 3 prices and adds one new size, and the grid
 * shows the new size. Timed from Edit family to the saved form; this measures the screens' own
 * speed, not a person typing (SC-003 asks under 2 minutes by hand).
 */
test("Edit family: 3 prices and a new size in one save, then the grid shows it", async () => {
  const { app, page } = await launch();
  try {
    await createFamilyOnScreen(page, {
      name: "PVC Pipe Supreme",
      axes: [
        ["Size", ["0.5 in", "0.75 in", "1 in"]],
        ["Class", ["4 kg"]],
      ],
      priceText: "120",
      openingText: "10",
    });
    // Open the grid first so we verify an already-open grid refreshes in place after Save (T052).
    await page.getByTestId(FAMILY_ROW_TEST_IDS.toggleButton).click();
    await expect(
      page
        .getByTestId(FAMILY_GRID_TEST_IDS.cellButton)
        .and(page.getByRole("button", { name: /^0\.5 in 4 kg: 120\.00, 10 pcs$/ })),
    ).toBeVisible();

    const started = Date.now();
    await page.getByTestId(FAMILY_ROW_TEST_IDS.editFamilyButton).click();
    const dialog = page.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.dialog);
    await expect(dialog.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.saveButton)).toBeVisible();
    await page.setViewportSize({ width: 1366, height: 768 });
    const scrollBody = dialog.getByTestId(DIALOG_SCROLL_BODY_TEST_IDS.body);
    await scrollBody.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    const saveBox = await dialog.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.saveButton).boundingBox();
    const headingBox = await dialog.getByRole("heading", { name: /Edit family/ }).boundingBox();
    expect(headingBox).not.toBeNull();
    expect(saveBox).not.toBeNull();
    expect(headingBox!.y).toBeGreaterThanOrEqual(0);
    expect(saveBox!.y + saveBox!.height).toBeLessThanOrEqual(768);
    const hasOuterScroll = await dialog.evaluate((element) => {
      const overlay = element.closest(".rt-BaseDialogScroll");
      return overlay ? overlay.scrollHeight > overlay.clientHeight + 1 : false;
    });
    expect(hasOuterScroll).toBe(false);
    await scrollBody.evaluate((element) => {
      element.scrollTop = 0;
    });
    for (const size of ["0.5 in", "0.75 in", "1 in"]) {
      await dialog
        .getByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput)
        .and(dialog.getByLabel(`Price of PVC Pipe Supreme ${size} 4 kg`))
        .fill("130");
    }
    await dialog
      .getByTestId(FAMILY_ATTRIBUTE_VALUES_TEST_IDS.newValueInput)
      .and(dialog.getByLabel("Add Size values"))
      .fill("1.25 in");
    await dialog.getByTestId(FAMILY_ATTRIBUTE_VALUES_TEST_IDS.showCombinationsButton).click();
    await dialog
      .getByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput)
      .and(dialog.getByLabel("Price of 1.25 in 4 kg"))
      .fill("150");
    await dialog
      .getByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.openingInput)
      .and(dialog.getByLabel("Opening stock of 1.25 in 4 kg"))
      .fill("2");
    await expect(dialog.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.summaryText)).toHaveText(
      "3 prices changed · 1 new",
    );
    await dialog.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.saveButton).click();
    await expect(dialog).toBeHidden();
    const editMs = Date.now() - started;
    console.log(`SC-003: 3 prices and a new size saved in ${editMs} ms`);
    expect(editMs).toBeLessThan(SC_003_LIMIT_MS);

    await expect(
      page
        .getByTestId(FAMILY_GRID_TEST_IDS.cellButton)
        .and(page.getByRole("button", { name: /^0\.5 in 4 kg: 130\.00, 10 pcs$/ })),
    ).toBeVisible();
    await expect(
      page
        .getByTestId(FAMILY_GRID_TEST_IDS.cellButton)
        .and(page.getByRole("button", { name: /^1\.25 in 4 kg: 150\.00, 2 pcs$/ })),
    ).toBeVisible();
  } finally {
    await forceQuit(app);
  }
});
