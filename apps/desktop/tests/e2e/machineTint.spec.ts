import { expect, test, type Page } from "@playwright/test";
import { forceQuit, launch } from "./launch";
import { SIDE_MENU_TEST_IDS } from "../../src/renderer/app/SideMenu/constants";
import { BILL_ACTIONS_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillActions/constants";
import { BILL_HEADER_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillHeader/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../src/renderer/features/billing/BillLineRow/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/components/BillSummaryPanel/constants";
import { NEW_BILL_SCREEN_TEST_IDS } from "../../src/renderer/features/billing/NewBillScreen/constants";
import { TINT_DESK_TEST_IDS } from "../../src/renderer/features/billing/TintDesk/constants";
import { TINTED_NOTE_TEST_IDS } from "../../src/renderer/features/billing/BillView/components/BillLinesTable/components/TintedNote/constants";

/**
 * Spec 020 T040 (US1–US4, quickstart scenarios 1–4): machine-tinted paint can, inline new shade,
 * last machine price pre-fill, and stockless tint-only billing on the built Electron app.
 */
async function seedMachineTintShop(page: Page) {
  await page.evaluate(async () => {
    const api = window.shopos;
    const brandRes = await api["catalogue.brands.save"]({ name: "Asian Paints" });
    if (!brandRes.ok) throw new Error(brandRes.message);
    await api["families.create"]({
      family: {
        name: "Apex Ultima",
        kind: "base_paint",
        brandId: brandRes.data.brand.id,
        spec: {},
        axisKeys: ["base_type", "pack_size"],
      },
      variants: [
        {
          axes: { base_type: "Base 1", pack_size: "4 L" },
          baseUom: "pcs",
          allowDecimal: false,
          sellingPricePaise: 120_000,
          openingQtyMilli: 10_000,
          petroleumClass: "NA",
          declaredQtyMilli: 4_000,
          declaredUom: "litre",
          sealedPackOnly: false,
          isSerialTracked: false,
        },
      ],
    });
  });
}

test("machine-tinted can, inline shade add, last price pre-fill, and tint only (spec 020 US1–US4)", async () => {
  const { app, page } = await launch();
  try {
    await seedMachineTintShop(page);
    await page
      .getByTestId(SIDE_MENU_TEST_IDS.entryButton)
      .filter({ hasText: /^New bill/ })
      .click();

    // US1 + US3: pick base paint, add shade inline at the counter, type ₹1,450, save bill
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("apex");
    await page
      .getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption)
      .filter({ hasText: /Apex Ultima/ })
      .click();
    await page.getByTestId(TINT_DESK_TEST_IDS.openAddShadeButton).click();
    await page.getByTestId(TINT_DESK_TEST_IDS.addShadeCodeInput).fill("7241");
    await page.getByTestId(TINT_DESK_TEST_IDS.addShadeNameInput).fill("Magnolia Mist");
    await page.getByTestId(TINT_DESK_TEST_IDS.saveShadeButton).click();
    await expect(page.getByTestId(TINT_DESK_TEST_IDS.saveShadeButton)).toBeHidden();
    await expect(
      page.getByTestId(TINT_DESK_TEST_IDS.shadeOption).filter({ hasText: /7241/ }),
    ).toHaveAttribute("aria-pressed", "true");
    const amountInput = page.getByTestId(TINT_DESK_TEST_IDS.amountInput);
    await amountInput.fill("1450");
    await expect(amountInput).toHaveValue("1450");
    const addToBillButton = page.getByTestId(TINT_DESK_TEST_IDS.addToBillButton);
    await expect(addToBillButton).toBeEnabled();
    await addToBillButton.click();

    await expect(page.getByTestId(BILL_LINE_ROW_TEST_IDS.tintText)).toContainText(
      "Asian Paints 7241 — Magnolia Mist",
    );
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(BILL_HEADER_TEST_IDS.titleHeading)).toBeVisible();
    await expect(page.getByTestId(TINTED_NOTE_TEST_IDS.mixText)).toContainText(
      "Asian Paints 7241 — Magnolia Mist",
    );
    await expect(page.getByTestId(TINTED_NOTE_TEST_IDS.nonReturnableBadge)).toBeVisible();

    // US4 + US2: start a second bill, verify last machine price ₹1,450 pre-fills, and bill Tint only
    await page.getByTestId(BILL_ACTIONS_TEST_IDS.leaveButton).click();
    await page.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput).fill("apex");
    await page
      .getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption)
      .filter({ hasText: /Apex Ultima/ })
      .click();
    await page.getByTestId(TINT_DESK_TEST_IDS.shadeOption).filter({ hasText: /7241/ }).click();
    await expect(page.getByTestId(TINT_DESK_TEST_IDS.lastPriceHint)).toContainText("₹1,450.00");
    await expect(page.getByTestId(TINT_DESK_TEST_IDS.amountInput)).toHaveValue("1450.00");
    await page.getByTestId(TINT_DESK_TEST_IDS.cancelButton).click();

    // Tint only (customer's own can): direct button on New bill
    await page.getByTestId(NEW_BILL_SCREEN_TEST_IDS.tintOnlyButton).click();
    await page.getByTestId(TINT_DESK_TEST_IDS.shadeOption).filter({ hasText: /7241/ }).click();
    await page.getByTestId(TINT_DESK_TEST_IDS.amountInput).fill("180");
    await page.getByTestId(TINT_DESK_TEST_IDS.addToBillButton).click();
    await page.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton).click();
    await expect(page.getByTestId(TINTED_NOTE_TEST_IDS.mixText)).toContainText(
      "Asian Paints 7241 — Magnolia Mist",
    );
  } finally {
    await forceQuit(app);
  }
});
