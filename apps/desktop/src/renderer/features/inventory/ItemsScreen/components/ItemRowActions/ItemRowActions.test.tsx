import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IItem } from "@shopos/core";
import { buildItem } from "../../../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { chooseRowAction } from "../../../../../../../tests/helpers/rowActions";
import { ItemRowActions } from "./ItemRowActions";
import type { IItemRowActionsProps } from "./types";

/** Anchor switch 6A: a single item, 205 pcs at ₹35, active, not in a family. */
const SWITCH = buildItem({ id: "switch", name: "Anchor switch 6A", pricePaise: 3500 });
/** Apex Exterior Emulsion APX2 1 L: one variant of a paint family. */
const APX2 = buildItem({ id: "apx2", name: "APX2 1 L", familyId: "family-apex" });

const MENU_ENTRIES = ["Edit", "Units", "Names and codes", "History", "Merge", "Deactivate"];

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

const menuEntryNames = () =>
  screen.getAllByRole("menuitem").map((menuEntry) => menuEntry.textContent);

describe("ItemRowActions: Adjust stock plus a ⋯ menu (owner request 2026-12-06)", () => {
  it("shows only Adjust stock and the ⋯ button on the row", () => {
    renderActions(SWITCH);

    const rowButtons = screen
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label") ?? button.textContent);

    expect(rowButtons).toEqual(["Adjust stock", "More actions for Anchor switch 6A"]);
  });

  it("Adjust stock opens straight from the row, without the menu", async () => {
    const { handlers } = renderActions(SWITCH);

    await userEvent.click(screen.getByRole("button", { name: "Adjust stock" }));

    expect(handlers.onAdjust).toHaveBeenCalledOnce();
  });

  it("the menu lists every other action, without Add variants for an item with no family", async () => {
    renderActions(SWITCH);

    await userEvent.click(
      screen.getByRole("button", { name: "More actions for Anchor switch 6A" }),
    );

    expect(menuEntryNames()).toEqual(MENU_ENTRIES);
  });

  it("the menu offers Add variants for a family's variant", async () => {
    renderActions(APX2);

    await userEvent.click(screen.getByRole("button", { name: "More actions for APX2 1 L" }));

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
    const { handlers, row } = renderActions(SWITCH);

    await chooseRowAction(row, actionName);

    expect(handlers[handlerName]).toHaveBeenCalledOnce();
  });

  it("choosing Add variants on a family's variant calls onAddVariants", async () => {
    const { handlers, row } = renderActions(APX2);

    await chooseRowAction(row, "Add variants");

    expect(handlers.onAddVariants).toHaveBeenCalledOnce();
  });

  it("an inactive item offers Reactivate instead of Deactivate", async () => {
    renderActions(buildItem({ name: "Old switch 5A", active: false }));

    await userEvent.click(screen.getByRole("button", { name: "More actions for Old switch 5A" }));

    expect(screen.getByRole("menuitem", { name: "Reactivate" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Deactivate" })).toBeNull();
  });

  it("opens the menu from the keyboard", async () => {
    renderActions(SWITCH);

    screen.getByRole("button", { name: "More actions for Anchor switch 6A" }).focus();
    await userEvent.keyboard("{Enter}");

    expect(await screen.findByRole("menu")).toBeTruthy();
  });
});
