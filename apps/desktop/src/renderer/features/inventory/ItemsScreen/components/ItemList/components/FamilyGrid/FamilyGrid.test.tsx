import { useState } from "react";
import userEvent from "@testing-library/user-event";
import type { IFamilyGrid, IItem } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../../../tests/helpers/testIdQueries";
import { ItemHistory } from "../../../../../../items/ItemHistory";
import type { IItemActionHandlers } from "../../../ItemActionsMenu";
import { ITEM_ACTIONS_MENU_TEST_IDS } from "../../../ItemActionsMenu/constants";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "./constants";
import { FamilyGrid } from "./FamilyGrid";
import { firstItemOf, rowAxisTitleOf, tabIndexOf } from "./gridFocus";

const APX1_1L = buildItem({ id: "apx1-1", name: "Apex APX1 1 L", pricePaise: 32_000 });
const APX1_4L = buildItem({ id: "apx1-4", name: "Apex APX1 4 L", stockMilli: -2_000 });
const APX2_1L = buildItem({ id: "apx2-1", name: "Apex APX2 1 L", active: false });
const APX2_4L = buildItem({ id: "apx2-4", name: "Apex APX2 4 L", pricePaise: 142_000 });
const cellOf = (item: IItem) => ({
  variantId: item.id,
  stockMilli: item.stockMilli,
  pricePaise: item.pricePaise,
  isActive: item.active,
});
const TAB_ONE = {
  tabAxes: {},
  rowValues: ["APX1", "APX2", "APX99"],
  columnValues: ["1 L", "4 L"],
  cells: [
    [cellOf(APX1_1L), cellOf(APX1_4L)],
    [cellOf(APX2_1L), cellOf(APX2_4L)],
    [null, null],
  ],
};
const GRID: IFamilyGrid = {
  axisKeys: ["base_type", "pack_size"],
  tabs: [TAB_ONE],
  items: [APX1_1L, APX1_4L, APX2_1L, APX2_4L],
};
const TWO_TABS: IFamilyGrid = {
  ...GRID,
  tabs: [
    { ...TAB_ONE, tabAxes: { finish: "Matt" } },
    { ...TAB_ONE, tabAxes: { finish: "Gloss" }, cells: [[cellOf(APX2_4L), null]] },
  ],
};
const NOOP = vi.fn();
const buildHandlers = (onHistory: () => void = vi.fn()): IItemActionHandlers => ({
  onEdit: vi.fn(),
  onAdjust: vi.fn(),
  onHistory,
  onUnits: NOOP,
  onMerge: NOOP,
  onNames: NOOP,
  onAddVariants: NOOP,
  onToggleActive: NOOP,
});

function renderMount(focusId: string | null = null) {
  const handlers = buildHandlers();
  const handlersFor = vi.fn(() => handlers);
  const props = { familyId: "apex", refreshKey: 0, focusVariantId: focusId, handlersFor };
  return { handlers, handlersFor, ...renderWithTheme(<FamilyGrid {...props} />) };
}
function renderGrid(grid = GRID, focusId: string | null = null) {
  installFakeShopos({ "families.grid": () => grid, "items.history": () => ({ events: [] }) });
  return renderMount(focusId);
}
function GridHarness() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [historyItem, setHistoryItem] = useState<IItem | null>(null);
  const handlersFor = (item: IItem) => buildHandlers(() => setHistoryItem(item));
  const props = { familyId: "apex", refreshKey, focusVariantId: null, handlersFor };
  return (
    <>
      <button onClick={() => setRefreshKey((current) => current + 1)}>Refresh</button>
      <FamilyGrid {...props} />
      {historyItem && <ItemHistory item={historyItem} onClose={() => setHistoryItem(null)} />}
    </>
  );
}
const findCell = (name: RegExp) =>
  screen.findByTestIdWithRole(TEST_IDS.cellButton, { role: "button", name });

describe("FamilyGrid (spec 021 US3)", () => {
  it("shows each cell's price over its stock, names the corner axis, and marks empty slots", async () => {
    renderGrid();
    expect(await findCell(/^APX1 1 L: 320\.00, 10 pcs$/)).toBeTruthy();
    expect(await findCell(/^APX1 4 L: 120\.00, -2 pcs\. Needs correction$/)).toBeTruthy();
    expect(await findCell(/^APX2 1 L: 120\.00, 10 pcs\. Inactive$/)).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Base paint" })).toBeTruthy();
    expect(screen.getAllByTestId(TEST_IDS.noItemText)).toHaveLength(2);
    expect([
      firstItemOf({ ...GRID, tabs: [] }),
      rowAxisTitleOf("finish"),
      rowAxisTitleOf(undefined),
    ]).toEqual([null, "Finish", ""]);
  });

  it("focuses the matched item when present, and falls back to the first item when stale", async () => {
    const firstRender = renderGrid(GRID, APX2_4L.id);
    const matchedCell = await findCell(/^APX2 4 L/);
    expect(document.activeElement).toBe(matchedCell);
    firstRender.unmount();
    renderGrid(GRID, "missing-id");
    const fallbackCell = await findCell(/^APX1 1 L/);
    expect(document.activeElement).toBe(fallbackCell);
  });

  it("moves with the arrow keys, skipping empty cells", async () => {
    renderGrid();
    const firstCell = await findCell(/^APX1 1 L/);
    expect(document.activeElement).toBe(firstCell);
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^APX2 4 L/ }));
  });

  it("opens Adjust stock with A, the item edit with Enter and History with H, ignoring modifiers", async () => {
    const { handlers, handlersFor } = renderGrid();
    await findCell(/^APX1 1 L/);
    await userEvent.keyboard("{Control>}a{/Control}");
    expect(handlers.onAdjust).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowDown}a{Enter}H");
    expect(handlersFor).toHaveBeenCalledWith(APX2_1L);
    expect(handlers.onAdjust).toHaveBeenCalledOnce();
    expect(handlers.onEdit).toHaveBeenCalledOnce();
    expect(handlers.onHistory).toHaveBeenCalledOnce();
  });

  it("returns focus to the cell after menu key → Esc and after '⋯ → History → Esc'", async () => {
    installFakeShopos({ "families.grid": () => GRID, "items.history": () => ({ events: [] }) });
    renderWithTheme(<GridHarness />);
    const firstCell = await findCell(/^APX1 1 L/);
    const findHistoryItem = () =>
      screen.findByTestIdWithText(ITEM_ACTIONS_MENU_TEST_IDS.menuItem, "History");
    expect(screen.getAllByTestId(ITEM_ACTIONS_MENU_TEST_IDS.moreButton)).toHaveLength(4);
    await userEvent.keyboard("{ContextMenu}");
    expect(await findHistoryItem()).toBeTruthy();
    await userEvent.keyboard("{Escape}{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^APX2 1 L/ }));

    firstCell.focus();
    await userEvent.keyboard("{ContextMenu}");
    await userEvent.click(await findHistoryItem());
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(document.activeElement).toBe(firstCell));
  });

  it("shows a tab for each value of a third attribute", async () => {
    renderGrid(TWO_TABS);
    expect(
      await screen.findByTestIdWithRole(TEST_IDS.tab, { role: "tab", name: /Gloss/ }),
    ).toBeTruthy();
    expect(screen.getByTestIdWithRole(TEST_IDS.tab, { role: "tab", name: /Matt/ })).toBeTruthy();
    expect([tabIndexOf(TWO_TABS, APX2_4L.id), tabIndexOf(TWO_TABS, "missing")]).toEqual([0, 0]);
  });

  it("shows an error on failed load, keeps the grid on failed refresh, and clears error on recovery", async () => {
    installFakeShopos({ "families.grid": () => Promise.reject(new Error("Could not load Apex.")) });
    const failedLoad = renderMount();
    expect(
      await screen.findByTestIdWithText(TEST_IDS.errorMessage, "Could not load Apex."),
    ).toBeTruthy();
    failedLoad.unmount();

    let shouldFail = false;
    installFakeShopos({
      "families.grid": () => (shouldFail ? Promise.reject(new Error("Refresh failed.")) : GRID),
    });
    renderWithTheme(<GridHarness />);
    const firstCell = await findCell(/^APX1 1 L/);
    shouldFail = true;
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(
      await screen.findByTestIdWithText(TEST_IDS.errorMessage, "Refresh failed."),
    ).toBeTruthy();
    expect(firstCell.isConnected).toBe(true);
    shouldFail = false;
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await vi.waitFor(() => expect(screen.queryByTestId(TEST_IDS.errorMessage)).toBeNull());
  });
});
