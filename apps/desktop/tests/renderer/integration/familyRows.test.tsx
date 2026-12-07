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
import { ITEM_ROW_ACTIONS_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemRowActions/constants";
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

const gridCell = (name: RegExp) =>
  screen.findByTestIdWithRole(FAMILY_GRID_TEST_IDS.cellButton, { role: "button", name });

describe("Family rows against the database (spec 021 US3)", () => {
  it("adjusts a cell's item from its right-click menu, and the grid stays open", async () => {
    const realShopos = installRealShopos();
    const [, halfInch6kg] = await createPvcPipe(realShopos);
    renderShopApp();
    await openScreen("Items");

    await userEvent.click(await screen.findByTestId(FAMILY_ROW_TEST_IDS.toggleButton));
    await userEvent.pointer({ keys: "[MouseRight]", target: await gridCell(/^0\.5 in 6 kg/) });
    await userEvent.click(
      await screen.findByTestIdWithRole(ITEM_ROW_ACTIONS_TEST_IDS.menuItem, {
        role: "menuitem",
        name: "Adjust stock",
      }),
    );
    await userEvent.click(await screen.findByRole("radio", { name: "Add to stock" }));
    await userEvent.type(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.quantityInput), "5");
    await userEvent.type(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.noteInput), "Counted");
    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));

    expect(await gridCell(/^0\.5 in 6 kg: 120\.00, 15 pcs$/)).toBeTruthy();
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
});
