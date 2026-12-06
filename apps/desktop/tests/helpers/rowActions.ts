import userEvent from "@testing-library/user-event";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "../../src/renderer/features/inventory/ItemsScreen/components/ItemRowActions/constants";
import { screen, within } from "./testIdQueries";

/**
 * Chooses one action from an item row's ⋯ menu, the way the cashier does: open the menu, then
 * pick the entry. The menu renders outside the row (a Radix portal), so the entry is found on
 * the whole screen.
 */
export async function chooseRowAction(row: HTMLElement, actionName: string): Promise<void> {
  await userEvent.click(within(row).getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.moreButton));
  await userEvent.click(
    await screen.findByTestIdWithText(ITEM_ROW_ACTIONS_TEST_IDS.menuItem, actionName),
  );
}
