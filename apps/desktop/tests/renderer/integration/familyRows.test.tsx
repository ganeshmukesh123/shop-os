import userEvent from "@testing-library/user-event";
import { waitFor } from "@testing-library/react";
import type { NewVariantInput } from "@shopos/core";
import { freezeShopClock, installRealShopos, type IRealShopos } from "../../helpers/realShopos";
import { checkLedgerAfterEachTest } from "../../helpers/stockLedger";
import { renderShopApp } from "./billingHarness";
import { openScreen } from "./inventoryHarness";
import { ADJUST_STOCK_DIALOG_TEST_IDS } from "../../../src/renderer/features/inventory/AdjustStockDialog/constants";
import { FAMILY_GRID_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/FamilyGrid/constants";
import { FAMILY_ROW_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/FamilyRow/constants";
import { ITEM_ROW_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/constants";
import { ITEM_LIST_TOOLBAR_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemListToolbar/constants";
import { screen } from "../../helpers/testIdQueries";

/** Spec 021 T035: family rows and the grid against the real handlers and SQLite (US3, FR-012). */
freezeShopClock();
checkLedgerAfterEachTest();

const pipeSize = (size: string, pipeClass: string): NewVariantInput => ({
  axes: { size, class: pipeClass },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 12_000,
  openingQtyMilli: 10_000,
  sealedPackOnly: false,
  isSerialTracked: false,
});

/** PVC Pipe: 0.5 in in 4 kg and 6 kg, 1 in in 4 kg only, 10 pcs each. */
async function createPvcPipe(realShopos: IRealShopos) {
  const created = await realShopos.fixture.handlers["families.create"]({
    family: { name: "PVC Pipe", kind: "general", spec: {}, axisKeys: ["size", "class"] },
    variants: [pipeSize("0.5 in", "4 kg"), pipeSize("0.5 in", "6 kg"), pipeSize("1 in", "4 kg")],
  });
  if (!created.ok) throw new Error(created.message);
  return created.data.variants;
}

/** Apex Exterior Emulsion: APX1 and APX2 bases, in 1 L and 4 L. */
async function createApex(realShopos: IRealShopos) {
  const pack = (base: string, size: string) => ({
    ...pipeSize("", ""),
    axes: { base_type: base, pack_size: size },
  });
  const created = await realShopos.fixture.handlers["families.create"]({
    family: {
      name: "Apex Exterior Emulsion",
      kind: "general",
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants: [pack("APX1", "1 L"), pack("APX1", "4 L"), pack("APX2", "1 L"), pack("APX2", "4 L")],
  });
  if (!created.ok) throw new Error(created.message);
}

const gridCell = (name: RegExp) =>
  screen.findByTestIdWithRole(FAMILY_GRID_TEST_IDS.cellButton, { role: "button", name });

describe("Family rows against the database (spec 021 US3)", () => {
  it("adjusts a cell's item from the grid and comes back to that cell, still open", async () => {
    const realShopos = installRealShopos();
    const [, halfInch6kg] = await createPvcPipe(realShopos);
    renderShopApp();
    await openScreen("Items");

    await userEvent.click(await screen.findByTestId(FAMILY_ROW_TEST_IDS.toggleButton));
    await gridCell(/^0\.5 in 4 kg/);
    await userEvent.keyboard("{ArrowRight}a");
    await userEvent.click(await screen.findByRole("radio", { name: "Add to stock" }));
    await userEvent.type(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.quantityInput), "5");
    await userEvent.type(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.noteInput), "Counted");
    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));

    const adjustedCell = await gridCell(/^0\.5 in 6 kg: 120\.00, 15 pcs$/);
    await waitFor(() => expect(document.activeElement).toBe(adjustedCell));
    expect(
      realShopos.countRows(
        "stock_movement",
        "movement_type = 'adjustment' and variant_id = ? and qty_base_milli = 5000",
        halfInch6kg!.id,
      ),
    ).toBe(1);
  });

  it("shows PVC Pipe as one row By family and its 3 items in the Flat list", async () => {
    const realShopos = installRealShopos();
    await createPvcPipe(realShopos);
    renderShopApp();
    await openScreen("Items");

    expect((await screen.findByTestId(FAMILY_ROW_TEST_IDS.detailText)).textContent).toBe(
      "Family · 2 sizes × 2 classes · 3 items",
    );
    expect(screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.countText).textContent).toBe(
      "3 items in 1 row",
    );

    await userEvent.click(
      screen.getByTestIdWithRole(ITEM_LIST_TOOLBAR_TEST_IDS.viewOption, {
        role: "radio",
        name: "Flat list",
      }),
    );

    await waitFor(() =>
      expect(screen.queryAllByTestId(ITEM_ROW_TEST_IDS.nameText)).toHaveLength(3),
    );
    expect(screen.queryByTestId(FAMILY_ROW_TEST_IDS.row)).toBeNull();
    expect(screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.countText).textContent).toBe("3 items");
  });

  it("reaches Adjust stock on APX2 4 L in 4 keys after typing apex (SC-004)", async () => {
    const realShopos = installRealShopos();
    await createApex(realShopos);
    renderShopApp();
    await openScreen("Items");
    await screen.findByTestId(FAMILY_ROW_TEST_IDS.row);
    screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput).focus();

    await userEvent.keyboard("apex");
    await waitFor(() => expect(screen.getByTestId(FAMILY_ROW_TEST_IDS.row)).toBeTruthy());
    const keysAfterApex = ["{ArrowDown}", "{ArrowDown}", "{ArrowRight}", "a"];
    await userEvent.keyboard(keysAfterApex[0]!);
    await gridCell(/^APX1 1 L/);
    await userEvent.keyboard(keysAfterApex.slice(1).join(""));

    const dialog = await screen.findByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.dialog);
    expect(dialog.textContent).toMatch(/APX2.*4 L/);
    expect(keysAfterApex.length).toBeLessThanOrEqual(6);
  });
});
