import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Item } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { buildItem, NEGATIVE_INACTIVE_ITEM } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { ItemsScreen } from "./ItemsScreen";
import { ITEMS_SCREEN_TEST_IDS } from "./constants";
import { ITEM_ROW_ACTIONS_TEST_IDS } from "./components/ItemRowActions/constants";
import { TOAST_TEST_IDS } from "../../../shared/components/Toast/constants";
import { ITEM_FORM_TEST_IDS } from "../ItemForm/constants";
import { IMPORT_PREVIEW_TEST_IDS } from "../../import/ImportPreview/constants";
import { ADJUST_STOCK_DIALOG_TEST_IDS } from "../AdjustStockDialog/constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

const PIPE = buildItem();

function renderItemsScreen(items: Item[], handlers: FakeCommandHandlers = {}) {
  const fakeShopos = installFakeShopos({
    "items.list": () => ({ items, total: items.length }),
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
  calls.filter((call) => call.commandName === "items.list").map((call) => call.input);

const pipeRow = async () =>
  (await screen.findByTestId(ITEMS_SCREEN_TEST_IDS.nameRowHeader)).closest("tr")!;

describe("ItemsScreen (design guidelines 5.1, PRD NFR-011)", () => {
  it("an item with negative stock and an inactive item each carry a word", async () => {
    renderItemsScreen([NEGATIVE_INACTIVE_ITEM]);

    expect(
      await screen.findByTestIdWithText(
        ITEMS_SCREEN_TEST_IDS.needsCorrectionBadge,
        "Negative stock: needs correction",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(ITEMS_SCREEN_TEST_IDS.inactiveBadge, "Inactive"),
    ).toBeTruthy();
  });
});

describe("ItemsScreen list, search and filters (US-1)", () => {
  it("lists each item with its price and stock, and counts them", async () => {
    renderItemsScreen([PIPE]);

    const row = await pipeRow();

    expect(
      within(row).getByTestIdWithText(ITEMS_SCREEN_TEST_IDS.priceCell, "₹120.00"),
    ).toBeTruthy();
    expect(within(row).getByTestIdWithText(ITEMS_SCREEN_TEST_IDS.stockCell, "10")).toBeTruthy();
    expect(screen.getByTestIdWithText(ITEMS_SCREEN_TEST_IDS.countText, "1 item")).toBeTruthy();
  });

  it("invites the first item when the shop has none", async () => {
    renderItemsScreen([]);

    expect(
      await screen.findByTestIdWithText(
        ITEMS_SCREEN_TEST_IDS.emptyText,
        "No items yet. Add your first item.",
      ),
    ).toBeTruthy();
    expect(screen.getByTestIdWithText(ITEMS_SCREEN_TEST_IDS.countText, "0 items")).toBeTruthy();
  });

  it("searches by name and says when nothing matches", async () => {
    const fakeShopos = renderItemsScreen([]);

    await userEvent.type(screen.getByTestId(ITEMS_SCREEN_TEST_IDS.searchInput), "tap");

    expect(
      await screen.findByTestIdWithText(ITEMS_SCREEN_TEST_IDS.emptyText, "No items match."),
    ).toBeTruthy();
    expect(listInputs(fakeShopos.calls).at(-1)).toMatchObject({ query: "tap" });
  });

  it("filters to inactive and needs-correction items", async () => {
    const fakeShopos = renderItemsScreen([]);

    await userEvent.click(screen.getByTestId(ITEMS_SCREEN_TEST_IDS.showInactiveCheckbox));
    await userEvent.click(screen.getByTestId(ITEMS_SCREEN_TEST_IDS.needsCorrectionCheckbox));

    await waitFor(() =>
      expect(listInputs(fakeShopos.calls).at(-1)).toMatchObject({
        includeInactive: true,
        needsCorrection: true,
      }),
    );
  });
});

describe("ItemsScreen actions (US-1, FR-006)", () => {
  it("deactivates an active item and reloads the list", async () => {
    const fakeShopos = renderItemsScreen([PIPE], {
      "items.update": () => ({ item: { ...PIPE, active: false } }),
    });

    await userEvent.click(
      within(await pipeRow()).getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.toggleActiveButton),
    );

    await waitFor(() => expect(listInputs(fakeShopos.calls)).toHaveLength(2));
    expect(fakeShopos.calls).toContainEqual({
      commandName: "items.update",
      input: { id: "item-pipe", active: false },
    });
  });

  it("shows the reason when reactivating fails", async () => {
    renderItemsScreen([{ ...PIPE, active: false }]);

    await userEvent.click(
      within(await pipeRow()).getByTestId(ITEM_ROW_ACTIONS_TEST_IDS.toggleActiveButton),
    );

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

    await userEvent.click(
      within(await pipeRow()).getByTestIdWithRole(ITEM_ROW_ACTIONS_TEST_IDS.actionButton, {
        role: "button",
        name: "Edit",
      }),
    );
    await userEvent.click(screen.getByTestId(ITEM_FORM_TEST_IDS.saveButton));

    await waitFor(() => expect(screen.queryByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBeNull());
    expect(listInputs(fakeShopos.calls)).toHaveLength(2);
  });

  it("adjusts stock and reloads the list when the adjustment is saved", async () => {
    const fakeShopos = renderItemsScreen([PIPE], {
      "stock.adjust": () => ({ item: PIPE, movement: null }),
    });

    await userEvent.click(
      within(await pipeRow()).getByTestIdWithRole(ITEM_ROW_ACTIONS_TEST_IDS.actionButton, {
        role: "button",
        name: "Adjust stock",
      }),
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
      within(await pipeRow()).getByTestIdWithRole(ITEM_ROW_ACTIONS_TEST_IDS.actionButton, {
        role: "button",
        name: "Adjust stock",
      }),
    );
    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.cancelButton));

    expect(screen.queryByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBeNull();
  });
});
