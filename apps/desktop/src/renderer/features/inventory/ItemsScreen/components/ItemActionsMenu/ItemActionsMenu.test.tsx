import userEvent from "@testing-library/user-event";
import type { IItem } from "@shopos/core";
import { buildItem } from "../../../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { chooseRowAction } from "../../../../../../../tests/helpers/rowActions";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { ITEM_ACTIONS_MENU_TEST_IDS } from "./constants";
import { ItemActionsMenu } from "./ItemActionsMenu";
import type { IItemActionsMenuProps } from "./types";

/** Anchor switch 6A: a single item, 205 pcs at ₹35, active, not in a family. */
const SWITCH = buildItem({ id: "switch", name: "Anchor switch 6A", pricePaise: 3500 });
/** Apex Exterior Emulsion APX2 1 L: one variant of a paint family. */
const APX2 = buildItem({ id: "apx2", name: "APX2 1 L", familyId: "family-apex" });

const MENU_ENTRIES = ["Edit", "Units", "Names and codes", "History", "Merge", "Deactivate"];

function renderMenu(item: IItem) {
  const handlers: Omit<IItemActionsMenuProps, "item"> = {
    onEdit: vi.fn(),
    onUnits: vi.fn(),
    onMerge: vi.fn(),
    onNames: vi.fn(),
    onHistory: vi.fn(),
    onAddVariants: vi.fn(),
    onToggleActive: vi.fn(),
  };
  const { container } = renderWithTheme(<ItemActionsMenu item={item} {...handlers} />);
  return { handlers, container };
}

const menuEntryNames = () =>
  screen
    .getAllByTestId(ITEM_ACTIONS_MENU_TEST_IDS.menuItem)
    .map((menuEntry) => menuEntry.textContent);

describe("ItemActionsMenu (spec 002 T102, spec 021 FR-011)", () => {
  it("names the ⋯ trigger after the item and lists actions without Add variants when not in a family", async () => {
    renderMenu(SWITCH);

    await userEvent.click(
      screen.getByTestIdWithRole(ITEM_ACTIONS_MENU_TEST_IDS.moreButton, {
        role: "button",
        name: "More actions for Anchor switch 6A",
      }),
    );

    expect(menuEntryNames()).toEqual(MENU_ENTRIES);
  });

  it("offers Add variants for an item that belongs to a family", async () => {
    renderMenu(APX2);

    await userEvent.click(screen.getByTestId(ITEM_ACTIONS_MENU_TEST_IDS.moreButton));

    expect(menuEntryNames()).toContain("Add variants");
  });

  it.each([
    ["Edit", "onEdit"],
    ["Units", "onUnits"],
    ["Names and codes", "onNames"],
    ["History", "onHistory"],
    ["Merge", "onMerge"],
    ["Deactivate", "onToggleActive"],
  ] as const)("choosing %s calls %s once", async (actionName, handlerName) => {
    const { handlers, container } = renderMenu(SWITCH);

    await chooseRowAction(container, actionName);

    expect(handlers[handlerName]).toHaveBeenCalledOnce();
  });

  it("choosing Add variants on a family's variant calls onAddVariants", async () => {
    const { handlers, container } = renderMenu(APX2);

    await chooseRowAction(container, "Add variants");

    expect(handlers.onAddVariants).toHaveBeenCalledOnce();
  });

  it("offers Reactivate instead of Deactivate for an inactive item", async () => {
    renderMenu(buildItem({ name: "Old switch 5A", active: false }));

    await userEvent.click(screen.getByTestId(ITEM_ACTIONS_MENU_TEST_IDS.moreButton));

    expect(
      screen.getByTestIdWithText(ITEM_ACTIONS_MENU_TEST_IDS.menuItem, "Reactivate"),
    ).toBeTruthy();
    expect(
      screen.queryByTestIdWithText(ITEM_ACTIONS_MENU_TEST_IDS.menuItem, "Deactivate"),
    ).toBeNull();
  });

  it("opens the menu from the keyboard", async () => {
    renderMenu(SWITCH);

    screen.getByTestId(ITEM_ACTIONS_MENU_TEST_IDS.moreButton).focus();
    await userEvent.keyboard("{Enter}");

    expect(await screen.findAllByTestId(ITEM_ACTIONS_MENU_TEST_IDS.menuItem)).toHaveLength(
      MENU_ENTRIES.length,
    );
  });
});
