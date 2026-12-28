import userEvent from "@testing-library/user-event";
import type { IItem } from "@shopos/core";
import { buildItem } from "../../../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { chooseRowAction } from "../../../../../../../tests/helpers/rowActions";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { ITEM_ACTIONS_MENU_TEST_IDS } from "../ItemActionsMenu/constants";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "./constants";
import { ItemRowActions } from "./ItemRowActions";
import type { IItemRowActionsProps } from "./types";

/** Anchor switch 6A: a single item, 205 pcs at ₹35, active, not in a family. */
const SWITCH = buildItem({ id: "switch", name: "Anchor switch 6A", pricePaise: 3500 });

function renderActions(item: IItem) {
  const handlers: Omit<IItemRowActionsProps, "item"> = {
    onEdit: vi.fn(),
    onAdjust: vi.fn(),
    onUnits: vi.fn(),
    onMerge: vi.fn(),
    onNames: vi.fn(),
    onHistory: vi.fn(),
    onAddVariants: vi.fn(),
    onToggleActive: vi.fn(),
  };
  const { container } = renderWithTheme(<ItemRowActions item={item} {...handlers} />);
  return { handlers, row: container };
}

describe("ItemRowActions: Adjust stock plus ItemActionsMenu (owner request 2026-12-06)", () => {
  it("shows only Adjust stock and the ⋯ menu button on the row", () => {
    renderActions(SWITCH);

    const rowButtons = screen
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label") ?? button.textContent);

    expect(rowButtons).toEqual(["Adjust stock", "More actions for Anchor switch 6A"]);
    expect(screen.getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.adjustButton)).toBeTruthy();
    expect(screen.getByTestId(ITEM_ACTIONS_MENU_TEST_IDS.moreButton)).toBeTruthy();
  });

  it("Adjust stock opens straight from the row, without the menu", async () => {
    const { handlers } = renderActions(SWITCH);

    await userEvent.click(screen.getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.adjustButton));

    expect(handlers.onAdjust).toHaveBeenCalledOnce();
  });

  it("forwards the item and action handlers to the row's ⋯ menu", async () => {
    const { handlers, row } = renderActions(SWITCH);

    await chooseRowAction(row, "Edit");

    expect(handlers.onEdit).toHaveBeenCalledOnce();
  });
});
