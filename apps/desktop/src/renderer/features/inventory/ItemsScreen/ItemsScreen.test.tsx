import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IItem } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { itemListFakes } from "../../../../../tests/helpers/itemListFakes";
import { buildItem, NEGATIVE_INACTIVE_ITEM } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { ItemsScreen } from "./ItemsScreen";
import { ITEMS_SCREEN_TEST_IDS } from "./constants";
import { ITEM_ROW_TEST_IDS } from "./components/ItemList/components/ItemRow/constants";
import { ITEM_LIST_TOOLBAR_TEST_IDS } from "./components/ItemListToolbar/constants";
import { ITEM_TILES_TEST_IDS } from "./components/ItemTiles/constants";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "./components/ItemRowActions/constants";
import { TOAST_TEST_IDS } from "../../../shared/components/Toast/constants";
import { ITEM_FORM_TEST_IDS } from "../ItemForm/constants";
import { IMPORT_PREVIEW_TEST_IDS } from "../../import/ImportPreview/constants";
import { ADJUST_STOCK_DIALOG_TEST_IDS } from "../AdjustStockDialog/constants";
import { chooseRowAction } from "../../../../../tests/helpers/rowActions";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

const PIPE = buildItem();

function renderItemsScreen(items: IItem[], handlers: FakeCommandHandlers = {}) {
  const fakeShopos = installFakeShopos({
    ...itemListFakes(items, true),
    ...handlers,
  });
  renderWithTheme(
    <ToastProvider>
      <ItemsScreen />
    </ToastProvider>,
  );
  return fakeShopos;
}

const listInputs = (calls: { commandName: string; input: unknown }[]) =>
  calls.filter((call) => call.commandName === "items.listRows").map((call) => call.input);

const pipeRow = async () => (await screen.findByTestId(ITEM_ROW_TEST_IDS.nameText)).closest("tr")!;

describe("ItemsScreen (design guidelines 5.1, PRD NFR-011)", () => {
  it("an item with negative stock and an inactive item each carry a word", async () => {
    renderItemsScreen([NEGATIVE_INACTIVE_ITEM]);

    expect(
      await screen.findByTestIdWithText(
        ITEM_ROW_TEST_IDS.warningText,
        "Needs correction: stock below zero",
      ),
    ).toBeTruthy();
    expect(screen.getByTestIdWithText(ITEM_ROW_TEST_IDS.inactiveText, "Inactive")).toBeTruthy();
  });
});

describe("ItemsScreen list, search and filters (US-1)", () => {
  it("lists each item with its price and stock, and counts them", async () => {
    renderItemsScreen([PIPE]);

    const row = await pipeRow();

    expect(within(row).getByTestIdWithText(ITEM_ROW_TEST_IDS.priceText, "120.00")).toBeTruthy();
    expect(within(row).getByTestIdWithText(ITEM_ROW_TEST_IDS.stockText, "10 pcs")).toBeTruthy();
    expect(screen.getByTestIdWithText(ITEM_LIST_TOOLBAR_TEST_IDS.countText, "1 item")).toBeTruthy();
  });

  it("invites the first item when the shop has none", async () => {
    renderItemsScreen([]);

    expect(
      await screen.findByTestIdWithText(
        ITEMS_SCREEN_TEST_IDS.emptyText,
        "No items yet. Add your first item.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(ITEM_LIST_TOOLBAR_TEST_IDS.countText, "0 items"),
    ).toBeTruthy();
  });

  it("searches by name and says when nothing matches", async () => {
    const fakeShopos = renderItemsScreen([]);

    await userEvent.type(screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput), "tap");

    expect(
      await screen.findByTestIdWithText(ITEMS_SCREEN_TEST_IDS.emptyText, "No items match."),
    ).toBeTruthy();
    expect(listInputs(fakeShopos.calls).at(-1)).toMatchObject({ query: "tap" });
  });

  it("lists the chosen tile, keeping the search text (spec 021 US1)", async () => {
    const fakeShopos = renderItemsScreen([]);
    await userEvent.type(screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput), "tap");

    await userEvent.click(
      screen.getByTestIdWithText(ITEM_TILES_TEST_IDS.tileButton, /^Needs correction/),
    );

    await waitFor(() =>
      expect(listInputs(fakeShopos.calls).at(-1)).toMatchObject({
        tile: "needsCorrection",
        query: "tap",
      }),
    );
    expect(
      (screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput) as HTMLInputElement).value,
    ).toBe("tap");
  });

  it("says the chosen tile is empty, in words of its own", async () => {
    renderItemsScreen([PIPE], itemListFakes([PIPE]));
    await pipeRow();

    await userEvent.click(
      screen.getByTestIdWithText(ITEM_TILES_TEST_IDS.tileButton, /^Needs correction/),
    );

    expect(
      await screen.findByTestIdWithText(
        ITEMS_SCREEN_TEST_IDS.emptyText,
        "No item needs correction.",
      ),
    ).toBeTruthy();
  });

  it("reloads the counts with the list after a change (FR-003)", async () => {
    const fakeShopos = renderItemsScreen([PIPE], {
      "items.update": () => ({ item: { ...PIPE, active: false } }),
    });

    await chooseRowAction(await pipeRow(), "Deactivate");

    await waitFor(() =>
      expect(fakeShopos.calls.filter((sent) => sent.commandName === "items.counts")).toHaveLength(
        2,
      ),
    );
  });
});

describe("ItemsScreen actions (US-1, FR-006)", () => {
  it("deactivates an active item and reloads the list", async () => {
    const fakeShopos = renderItemsScreen([PIPE], {
      "items.update": () => ({ item: { ...PIPE, active: false } }),
    });

    await chooseRowAction(await pipeRow(), "Deactivate");

    await waitFor(() => expect(listInputs(fakeShopos.calls)).toHaveLength(2));
    expect(fakeShopos.calls).toContainEqual({
      commandName: "items.update",
      input: { id: "item-pipe", active: false },
    });
  });

  it("shows the reason when reactivating fails", async () => {
    renderItemsScreen([{ ...PIPE, active: false }]);

    await chooseRowAction(await pipeRow(), "Reactivate");

    expect((await screen.findByTestId(TOAST_TEST_IDS.message)).textContent).toBe(
      "Error no fake for items.update",
    );
  });

  it("opens the add form and closes it on Cancel", async () => {
    renderItemsScreen([]);

    await userEvent.click(screen.getByTestId(ITEMS_SCREEN_TEST_IDS.addButton));
    expect(
      screen.getByTestIdWithRole(ITEM_FORM_TEST_IDS.dialog, { role: "dialog", name: "Add item" }),
    ).toBeTruthy();
    await userEvent.click(screen.getByTestId(ITEM_FORM_TEST_IDS.cancelButton));

    expect(screen.queryByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBeNull();
  });

  it("edits an item and reloads the list when it is saved", async () => {
    const fakeShopos = renderItemsScreen([PIPE], { "items.update": () => ({ item: PIPE }) });

    await chooseRowAction(await pipeRow(), "Edit");
    await userEvent.click(screen.getByTestId(ITEM_FORM_TEST_IDS.saveButton));

    await waitFor(() => expect(screen.queryByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBeNull());
    expect(listInputs(fakeShopos.calls)).toHaveLength(2);
  });

  it("adjusts stock and reloads the list when the adjustment is saved", async () => {
    const fakeShopos = renderItemsScreen([PIPE], {
      "stock.adjust": () => ({ item: PIPE, movement: null }),
    });

    await userEvent.click(
      within(await pipeRow()).getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.adjustButton),
    );
    await userEvent.type(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.quantityInput), "5");
    await userEvent.type(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.noteInput), "New box");
    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));

    await waitFor(() => expect(screen.queryByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBeNull());
    expect(listInputs(fakeShopos.calls)).toHaveLength(2);
  });

  it("closes the adjust dialog on Cancel", async () => {
    renderItemsScreen([PIPE]);

    await userEvent.click(
      within(await pipeRow()).getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.adjustButton),
    );
    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.cancelButton));

    expect(screen.queryByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBeNull();
  });
});
