import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/** The ⋯ button's name starts with this (uiText.items.moreActions, "More actions for {item}"). */
const MORE_ACTIONS_NAME = /^More actions for /;

/**
 * Chooses one action from an item row's ⋯ menu, the way the cashier does: open the menu, then
 * pick the entry. The menu renders outside the row (a Radix portal), so the entry is found on
 * the whole screen.
 */
export async function chooseRowAction(row: HTMLElement, actionName: string): Promise<void> {
  await userEvent.click(within(row).getByRole("button", { name: MORE_ACTIONS_NAME }));
  await userEvent.click(await screen.findByRole("menuitem", { name: actionName }));
}
