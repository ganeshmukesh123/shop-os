import { expect, type Page } from "@playwright/test";
import { chooseItemsTool } from "./itemsTools";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { AXIS_PICKER_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/components/AxisPicker/constants";
import { FAMILY_FORM_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/constants";
import { FAMILY_HEADER_FIELDS_TEST_IDS } from "../../src/renderer/features/items/FamilyForm/components/FamilyHeaderFields/constants";
import { PREVIEW_ROW_TEST_IDS } from "../../src/renderer/features/items/VariantPreview/components/PreviewRow/constants";

export interface INewFamilyOnScreen {
  name: string;
  /** Attribute name and its values, as the New family form names them: ["Size", ["0.5 in"]] */
  axes: [string, string[]][];
  priceText: string;
  openingText: string;
}

/** Open Items, then make a family in pieces through New family, every combination kept. */
export async function createFamilyOnScreen(page: Page, family: INewFamilyOnScreen) {
  await page
    .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
    .filter({ hasText: /^Items/ })
    .click();
  await chooseItemsTool(page, "New family");
  const form = page.getByTestId(FAMILY_FORM_TEST_IDS.dialog);
  await form.getByTestId(FAMILY_HEADER_FIELDS_TEST_IDS.familyNameInput).fill(family.name);
  await form
    .getByTestId(FAMILY_HEADER_FIELDS_TEST_IDS.select)
    .and(form.getByRole("combobox", { name: "Unit" }))
    .click();
  await page
    .getByTestId(FAMILY_HEADER_FIELDS_TEST_IDS.option)
    .filter({ hasText: "Pieces" })
    .click();
  for (const [axisName, values] of family.axes) {
    await form
      .getByTestId(AXIS_PICKER_TEST_IDS.axisCheckbox)
      .and(form.getByRole("checkbox", { name: axisName, exact: true }))
      .click();
    await form
      .getByTestId(AXIS_PICKER_TEST_IDS.valuesInput)
      .and(form.getByLabel(`Values for ${axisName}, separated by commas`))
      .fill(values.join(", "));
  }
  await form.getByTestId(FAMILY_FORM_TEST_IDS.showCombinationsButton).click();
  const priceFields = form
    .getByTestId(PREVIEW_ROW_TEST_IDS.input)
    .and(form.getByLabel(/^Price \(₹\) for /));
  const openingFields = form
    .getByTestId(PREVIEW_ROW_TEST_IDS.input)
    .and(form.getByLabel(/^Opening stock \(pcs\) for /));
  const expectedRows = family.axes.reduce((count, [, values]) => count * values.length, 1);
  await expect(priceFields).toHaveCount(expectedRows);
  for (const priceField of await priceFields.all()) {
    await priceField.fill(family.priceText);
  }
  for (const openingField of await openingFields.all()) {
    await openingField.fill(family.openingText);
  }
  await form.getByTestId(FAMILY_FORM_TEST_IDS.saveFamilyButton).click();
  await expect(form).toBeHidden();
}
