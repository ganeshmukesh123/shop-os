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

function renderGrid(grid = GRID, focusVariantId: string | null = null) {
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
  renderWithTheme(
    <FamilyGrid
      familyId="family-apex"
      refreshKey={0}
      focusVariantId={focusVariantId}
      handlersFor={handlersFor}
    />,
  );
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

  it("focuses the item a search matched, and the first item otherwise", async () => {
    renderGrid(GRID, APX2_4L.id);

    const matchedCell = await findCell(/^APX2 4 L/);

    expect(document.activeElement).toBe(matchedCell);
  });

  it("moves with the arrow keys, skipping empty cells", async () => {
    renderGrid();
    const firstCell = await findCell(/^APX1 1 L/);
    expect(document.activeElement).toBe(firstCell);

    await userEvent.keyboard("{ArrowRight}{ArrowDown}{ArrowDown}");

    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^APX2 4 L/ }));
  });

  it("opens Adjust stock with A, the item edit with Enter and History with H", async () => {
    const { handlers, handlersFor } = renderGrid();
    await findCell(/^APX1 1 L/);

    await userEvent.keyboard("{ArrowDown}a");
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("H");

    expect(handlersFor).toHaveBeenCalledWith(APX2_1L);
    expect(handlers.onAdjust).toHaveBeenCalledTimes(1);
    expect(handlers.onEdit).toHaveBeenCalledTimes(1);
    expect(handlers.onHistory).toHaveBeenCalledTimes(1);
  });

  it("opens the other actions by the menu key or a right-click; cells have no ⋯ (design 2)", async () => {
    renderGrid();
    const firstCell = await findCell(/^APX1 1 L/);

    expect(screen.queryAllByTestId(ITEM_ROW_ACTIONS_TEST_IDS.moreButton)).toHaveLength(0);
    await userEvent.keyboard("{ContextMenu}");
    expect(
      await screen.findByTestIdWithRole(ITEM_ROW_ACTIONS_TEST_IDS.menuItem, {
        role: "menuitem",
        name: "Deactivate",
      }),
    ).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await userEvent.pointer({ keys: "[MouseRight]", target: firstCell });
    expect(
      await screen.findByTestIdWithRole(ITEM_ROW_ACTIONS_TEST_IDS.menuItem, {
        role: "menuitem",
        name: "History",
      }),
    ).toBeTruthy();
  });

  it("names the side attribute in the corner and says how the keys work", async () => {
    renderGrid();
    await findCell(/^APX1 1 L/);

    expect(screen.getByTestId(TEST_IDS.cornerHeader).textContent).toBe("Base paint");
    expect(screen.getByTestId(TEST_IDS.hintText).textContent).toBe(
      "Each cell is one item. Arrow keys move, A adjusts stock, Enter edits, the menu key or a right-click for the rest.",
    );
  });

  it("shows a tab for each value of a third attribute", async () => {
    renderGrid(TWO_TABS);

    expect(
      await screen.findByTestIdWithRole(TEST_IDS.tab, { role: "tab", name: /Gloss/ }),
    ).toBeTruthy();
    expect(screen.getByTestIdWithRole(TEST_IDS.tab, { role: "tab", name: /Matt/ })).toBeTruthy();
  });
});
