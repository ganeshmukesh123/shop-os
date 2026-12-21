import userEvent from "@testing-library/user-event";
import { waitFor } from "@testing-library/react";
import type { AxisKey } from "@shopos/core";
import { freezeShopClock, installRealShopos, type IRealShopos } from "../../helpers/realShopos";
import { checkLedgerAfterEachTest } from "../../helpers/stockLedger";
import { renderShopApp } from "./billingHarness";
import { openScreen } from "./inventoryHarness";
import { ADJUST_STOCK_DIALOG_TEST_IDS as ADJUST } from "../../../src/renderer/features/inventory/AdjustStockDialog/constants";
import { FAMILY_GRID_TEST_IDS as GRID } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/FamilyGrid/constants";
import { FAMILY_ROW_TEST_IDS as ROW } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/FamilyRow/constants";
import { ITEM_ROW_TEST_IDS as ITEM } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/constants";
import { ITEM_LIST_TOOLBAR_TEST_IDS as BAR } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemListToolbar/constants";
import { screen } from "../../helpers/testIdQueries";

/** Spec 021 T035: family rows and the grid against the real handlers and SQLite (US3, FR-012). */
freezeShopClock();
checkLedgerAfterEachTest();

const PVC = ["0.5 in|4 kg", "0.5 in|6 kg", "1 in|4 kg"];
const APEX = ["APX1|1 L", "APX1|4 L", "APX2|1 L", "APX2|4 L"];
const BASE = {
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 12_000,
  openingQtyMilli: 10_000,
  sealedPackOnly: false,
  isSerialTracked: false,
} as const;
const gridCell = (name: RegExp) =>
  screen.findByTestIdWithRole(GRID.cellButton, { role: "button", name });
const waitRows = (count: number) =>
  waitFor(() => expect(screen.getAllByTestId(ROW.row)).toHaveLength(count));

async function seed(db: IRealShopos, name: string, axisKeys: [AxisKey, AxisKey], specs: string[]) {
  const variants = specs.map((spec) => {
    const [first = "", second = ""] = spec.split("|");
    return { ...BASE, axes: { [axisKeys[0]]: first, [axisKeys[1]]: second } };
  });
  const created = await db.fixture.handlers["families.create"]({
    family: { name, kind: "general", spec: {}, axisKeys },
    variants,
  });
  if (!created.ok) throw new Error(created.message);
  return created.data.variants;
}

describe("Family rows against the database (spec 021 US3)", () => {
  it("adjusts a cell from the grid, returns focus to it, and switches to Flat list", async () => {
    const db = installRealShopos();
    const [, halfInch6kg] = await seed(db, "PVC Pipe", ["size", "class"], PVC);
    renderShopApp();
    await openScreen("Items");
    const detail = await screen.findByTestId(ROW.detailText);
    expect(detail.textContent).toBe("Family · 2 sizes × 2 classes · 3 items");
    expect(screen.getByTestId(BAR.countText).textContent).toBe("3 items in 1 row");
    await userEvent.click(screen.getByTestId(ROW.toggleButton));
    await gridCell(/^0\.5 in 4 kg/);
    await userEvent.keyboard("{ArrowRight}a");
    await userEvent.click(await screen.findByRole("radio", { name: "Add to stock" }));
    await userEvent.type(screen.getByTestId(ADJUST.quantityInput), "5");
    await userEvent.type(screen.getByTestId(ADJUST.noteInput), "Counted");
    await userEvent.click(screen.getByTestId(ADJUST.saveButton));
    const adjusted = await gridCell(/^0\.5 in 6 kg: 120\.00, 15 pcs$/);
    await waitFor(() => expect(document.activeElement).toBe(adjusted));
    const where = "movement_type = 'adjustment' and variant_id = ? and qty_base_milli = 5000";
    expect(db.countRows("stock_movement", where, halfInch6kg!.id)).toBe(1);
    await userEvent.click(screen.getByRole("radio", { name: "Flat list" }));
    await waitFor(() => expect(screen.queryAllByTestId(ITEM.nameText)).toHaveLength(3));
    expect(screen.queryByTestId(ROW.row)).toBeNull();
    expect(screen.getByTestId(BAR.countText).textContent).toBe("3 items");
  });

  it("focuses a non-first match on ↓, handles repeated ↓, and never steals search focus (SC-004)", async () => {
    const db = installRealShopos();
    await seed(db, "PVC Pipe", ["size", "class"], PVC);
    await seed(db, "Apex Exterior Emulsion", ["base_type", "pack_size"], APEX);
    renderShopApp();
    await openScreen("Items");
    await waitRows(2);
    await userEvent.click(screen.getAllByTestId(ROW.toggleButton)[1]!);
    await gridCell(/^0\.5 in 4 kg/);
    const search = screen.getByTestId(BAR.searchInput) as HTMLInputElement;
    await userEvent.type(search, "apex");
    await waitRows(1);
    await userEvent.clear(search);
    await waitRows(2);
    await userEvent.type(search, "a");
    expect(search.value).toBe("a");
    expect(screen.queryByTestId(ADJUST.dialog)).toBeNull();
    await userEvent.clear(search);
    await userEvent.type(search, "APX2 4 L");
    await waitRows(1);
    await userEvent.keyboard("{ArrowDown}");
    const matched = await gridCell(/^APX2 4 L/);
    await waitFor(() => expect(document.activeElement).toBe(matched));
    await userEvent.keyboard("/{ArrowDown}");
    await waitFor(() => expect(document.activeElement).toBe(matched));
    await userEvent.keyboard("a");
    expect((await screen.findByTestId(ADJUST.dialog)).textContent).toMatch(/APX2.*4 L/);
  });
});
