import userEvent from "@testing-library/user-event";
import type { IFamilyGrid, IItem } from "@shopos/core";
import { installFakeShopos } from "../../../../../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../../../tests/helpers/testIdQueries";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "../../../ItemRowActions/constants";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "./constants";
import { FamilyGrid } from "./FamilyGrid";

/** Spec 021 T032 (FR-011, FR-012, contracts/items-screen.md FamilyGrid). */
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

const GRID: IFamilyGrid = {
  axisKeys: ["base_type", "pack_size"],
  tabs: [
    {
      tabAxes: {},
      rowValues: ["APX1", "APX2", "APX99"],
      columnValues: ["1 L", "4 L"],
      cells: [
        [cellOf(APX1_1L), cellOf(APX1_4L)],
        [cellOf(APX2_1L), cellOf(APX2_4L)],
        [null, null],
      ],
    },
  ],
  items: [APX1_1L, APX1_4L, APX2_1L, APX2_4L],
};

const TWO_TABS: IFamilyGrid = {
  ...GRID,
  tabs: [
    { ...GRID.tabs[0]!, tabAxes: { finish: "Matt" } },
    { ...GRID.tabs[0]!, tabAxes: { finish: "Gloss" } },
  ],
};

function renderGrid(grid = GRID) {
  installFakeShopos({ "families.grid": () => grid });
  const handlers = {
    onEdit: vi.fn(),
    onAdjust: vi.fn(),
    onUnits: vi.fn(),
    onMerge: vi.fn(),
    onNames: vi.fn(),
    onHistory: vi.fn(),
    onAddVariants: vi.fn(),
    onToggleActive: vi.fn(),
  };
  const handlersFor = vi.fn(() => handlers);
  renderWithTheme(<FamilyGrid familyId="family-apex" refreshKey={0} handlersFor={handlersFor} />);
  return { handlers, handlersFor };
}

const findCell = (name: RegExp) =>
  screen.findByTestIdWithRole(TEST_IDS.cellButton, { role: "button", name });

describe("FamilyGrid (spec 021 US3)", () => {
  it("shows each cell's price over its stock, with words for below zero and inactive", async () => {
    renderGrid();

    expect(await findCell(/^APX1 1 L: 320\.00, 10 pcs$/)).toBeTruthy();
    expect(await findCell(/^APX1 4 L: 120\.00, -2 pcs\. Needs correction$/)).toBeTruthy();
    expect(await findCell(/^APX2 1 L: 120\.00, 10 pcs\. Inactive$/)).toBeTruthy();
    expect(screen.getAllByTestId(TEST_IDS.noItemText)).toHaveLength(2);
  });

  it("focuses its first item when it opens", async () => {
    renderGrid();

    const firstCell = await findCell(/^APX1 1 L/);

    expect(document.activeElement).toBe(firstCell);
  });

  it("edits on a click and has no single-key shortcuts (owner, 2026-12-07)", async () => {
    const { handlers } = renderGrid();
    const firstCell = await findCell(/^APX1 1 L/);

    await userEvent.keyboard("aH{ArrowRight}");
    await userEvent.click(firstCell);

    expect(handlers.onAdjust).not.toHaveBeenCalled();
    expect(handlers.onHistory).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(firstCell);
    expect(handlers.onEdit).toHaveBeenCalledTimes(1);
  });

  it("opens the item's actions, Adjust stock first, on a right-click; cells have no ⋯", async () => {
    const { handlers } = renderGrid();
    const firstCell = await findCell(/^APX1 1 L/);

    expect(screen.queryAllByTestId(ITEM_ROW_ACTIONS_TEST_IDS.moreButton)).toHaveLength(0);
    await userEvent.pointer({ keys: "[MouseRight]", target: firstCell });
    const entries = await screen.findAllByTestIdWithRole(ITEM_ROW_ACTIONS_TEST_IDS.menuItem, {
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
    await userEvent.click(entries[0]!);

    expect(handlers.onAdjust).toHaveBeenCalledTimes(1);
  });

  it("names the side attribute in the corner", async () => {
    renderGrid();
    await findCell(/^APX1 1 L/);

    expect(screen.getByTestId(TEST_IDS.cornerHeader).textContent).toBe("Base paint");
  });

  it("shows a tab for each value of a third attribute", async () => {
    renderGrid(TWO_TABS);

    expect(
      await screen.findByTestIdWithRole(TEST_IDS.tab, { role: "tab", name: /Gloss/ }),
    ).toBeTruthy();
    expect(screen.getByTestIdWithRole(TEST_IDS.tab, { role: "tab", name: /Matt/ })).toBeTruthy();
  });
});
