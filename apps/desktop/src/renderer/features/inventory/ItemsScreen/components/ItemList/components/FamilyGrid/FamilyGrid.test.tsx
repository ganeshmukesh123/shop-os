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
import { FamilyGrid, rowAxisTitleOf } from "./FamilyGrid";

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
const FINISH_TABS = [
  { ...TAB_ONE, tabAxes: { finish: "Matt" } },
  { ...TAB_ONE, tabAxes: { finish: "Gloss" }, cells: [[cellOf(APX2_4L), null]] },
  { ...TAB_ONE, tabAxes: { finish: "Satin" } },
];
const EMPTY_GRID: IFamilyGrid = { ...GRID, tabs: [] };
const TWO_TABS: IFamilyGrid = { ...GRID, tabs: FINISH_TABS.slice(0, 2) };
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

function renderGrid(grid: IFamilyGrid | Error = GRID) {
  const readGrid = () => (grid instanceof Error ? Promise.reject(grid) : grid);
  installFakeShopos({ "families.grid": readGrid, "items.history": () => ({ events: [] }) });
  const handlers = buildHandlers();
  const handlersFor = vi.fn(() => handlers);
  const props = { familyId: "apex", refreshKey: 0, handlersFor };
  return { handlers, handlersFor, ...renderWithTheme(<FamilyGrid {...props} />) };
}
function GridHarness() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [historyItem, setHistoryItem] = useState<IItem | null>(null);
  const handlersFor = (item: IItem) => buildHandlers(() => setHistoryItem(item));
  return (
    <>
      <button onClick={() => setRefreshKey((current) => current + 1)}>Refresh</button>
      <FamilyGrid familyId="apex" refreshKey={refreshKey} handlersFor={handlersFor} />
      {historyItem && <ItemHistory item={historyItem} onClose={() => setHistoryItem(null)} />}
    </>
  );
}
const findCell = (name: RegExp) =>
  screen.findByTestIdWithRole(TEST_IDS.cellButton, { role: "button", name });

describe("FamilyGrid (spec 021 US3)", () => {
  it("shows each cell's price over its stock, names the corner axis, and marks empty slots", async () => {
    renderGrid();
    const firstCell = await findCell(/^APX1 1 L: 320\.00, 10 pcs$/);
    await findCell(/^APX1 4 L: 120\.00, -2 pcs\. Needs correction$/);
    await findCell(/^APX2 1 L: 120\.00, 10 pcs\. Inactive$/);
    expect(document.activeElement).not.toBe(firstCell);
    expect(screen.getByTestId(TEST_IDS.cornerHeader).textContent).toBe("Base paint");
    expect(screen.getByTestId(TEST_IDS.hintText).textContent).toBe(
      "Click a cell to edit; right-click for Adjust stock and other actions.",
    );
    expect(screen.getAllByTestId(TEST_IDS.noItemText)).toHaveLength(2);
    expect([rowAxisTitleOf("finish"), rowAxisTitleOf(undefined)]).toEqual(["Finish", ""]);
  });

  it("edits on click and has no single-key shortcuts (owner, 2026-12-07)", async () => {
    const { handlers } = renderGrid();
    const firstCell = await findCell(/^APX1 1 L/);

    firstCell.focus();
    await userEvent.keyboard("aH{ArrowRight}");
    await userEvent.click(firstCell);

    expect(handlers.onAdjust).not.toHaveBeenCalled();
    expect(handlers.onHistory).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(firstCell);
    expect(handlers.onEdit).toHaveBeenCalledTimes(1);
  });

  it("opens cell menu with Adjust stock first on right-click, no ⋯, and restores focus", async () => {
    const { handlers } = renderGrid();
    const firstCell = await findCell(/^APX1 1 L/);

    expect(screen.queryAllByTestId(ITEM_ACTIONS_MENU_TEST_IDS.moreButton)).toHaveLength(0);
    expect(firstCell.getAttribute("aria-haspopup")).toBe("menu");
    await userEvent.pointer({ keys: "[MouseRight]", target: firstCell });
    expect(screen.getByRole("menu", { name: "More actions for Apex APX1 1 L" })).toBeTruthy();
    const entries = await screen.findAllByTestIdWithRole(ITEM_ACTIONS_MENU_TEST_IDS.menuItem, {
      role: "menuitem",
    });
    expect(entries.map((entry) => entry.textContent)).toEqual([
      "Adjust stock",
      "Edit",
      "Units",
      "Names and codes",
      "History",
      "Merge",
      "Deactivate",
    ]);
    await userEvent.keyboard("{ArrowDown}{Escape}");
    expect(document.activeElement).toBe(firstCell);

    await userEvent.pointer({ keys: "[MouseRight]", target: firstCell });
    await userEvent.click(await screen.findByRole("menuitem", { name: "Adjust stock" }));
    expect(handlers.onAdjust).toHaveBeenCalledTimes(1);
  });

  it("returns focus to the cell after right-click → History → Esc", async () => {
    installFakeShopos({ "families.grid": () => GRID, "items.history": () => ({ events: [] }) });
    renderWithTheme(<GridHarness />);
    const firstCell = await findCell(/^APX1 1 L/);

    await userEvent.pointer({ keys: "[MouseRight]", target: firstCell });
    await userEvent.click(
      await screen.findByTestIdWithText(ITEM_ACTIONS_MENU_TEST_IDS.menuItem, "History"),
    );
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");

    await vi.waitFor(() => expect(document.activeElement).toBe(firstCell));
  });

  it("shows a tab for each value of a third attribute, and the first tab when the chosen one goes", async () => {
    let grid: IFamilyGrid = { ...GRID, tabs: FINISH_TABS };
    installFakeShopos({ "families.grid": () => grid });
    renderWithTheme(<GridHarness />);
    const findTab = (name: RegExp) =>
      screen.findByTestIdWithRole(TEST_IDS.tab, { role: "tab", name });
    await userEvent.click(await findTab(/Satin/));
    grid = TWO_TABS;
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await vi.waitFor(() => expect(screen.queryByRole("tab", { name: /Satin/ })).toBeNull());
    expect((await findTab(/Matt/)).getAttribute("aria-selected")).toBe("true");
  });

  it("says so when every item of the family has been merged away", async () => {
    renderGrid(EMPTY_GRID);
    await screen.findByText("This family has no items left.");
  });

  it("shows an error on failed load, keeps the grid on failed refresh, and clears on recovery", async () => {
    const failedLoad = renderGrid(new Error("Could not load Apex."));
    await screen.findByTestIdWithText(TEST_IDS.errorMessage, "Could not load Apex.");
    failedLoad.unmount();
    let shouldFail = false;
    installFakeShopos({
      "families.grid": () => (shouldFail ? Promise.reject(new Error("Refresh failed.")) : GRID),
    });
    renderWithTheme(<GridHarness />);
    const firstCell = await findCell(/^APX1 1 L/);
    shouldFail = true;
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await screen.findByTestIdWithText(TEST_IDS.errorMessage, "Refresh failed.");
    expect(firstCell.isConnected).toBe(true);
    shouldFail = false;
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await vi.waitFor(() => expect(screen.queryByTestId(TEST_IDS.errorMessage)).toBeNull());
  });
});
