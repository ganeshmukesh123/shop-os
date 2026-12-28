import { fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../tests/helpers/renderWithTheme";
import { screen, within } from "../../../../tests/helpers/testIdQueries";
import { BILLS_SCREEN_TEST_IDS } from "../../features/bills/BillsScreen/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../features/billing/NewBillScreen/components/BillSearchBox/constants";
import { IMPORT_PREVIEW_TEST_IDS } from "../../features/import/ImportPreview/constants";
import { ITEMS_MORE_MENU_TEST_IDS } from "../../features/inventory/ItemsScreen/components/ItemsMoreMenu/constants";
import { SIDE_MENU_TEST_IDS } from "../SideMenu/constants";
import { ToastProvider } from "../../shared/components/Toast";
import { App } from "./App";

/** Renders the app and waits until New bill has put the cursor in its search box, as it does on start. */
async function renderApp() {
  installFakeShopos({
    "settings.clockCheck": () => ({ warnings: [] }),
    "items.list": () => ({ items: [], total: 0 }),
    "bills.draft.load": () => ({ payload: null }),
  });
  renderWithTheme(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );
  const searchBox = await screen.findByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput);
  await waitFor(() => expect(document.activeElement).toBe(searchBox));
  return screen.getByTestId(SIDE_MENU_TEST_IDS.nav);
}

const pressCtrlB = () => fireEvent.keyDown(window, { key: "b", ctrlKey: true });
/** A screen's entry, by the name the cashier sees or hears. */
const menuEntry = (menu: HTMLElement, name: string) =>
  within(menu).getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, { role: "button", name });
const menuToggle = (menu: HTMLElement) => within(menu).getByTestId(SIDE_MENU_TEST_IDS.toggleButton);
const toggleLabel = (menu: HTMLElement) => menuToggle(menu).getAttribute("aria-label");

beforeEach(() => window.localStorage.clear());

/** Spec 019: the side menu folds to a rail of symbols, by its button or Ctrl or Cmd + B. */
describe("App side menu folding (spec 019 US1, US3)", () => {
  it("collapses from its button, then opens Bills from the rail (US1)", async () => {
    const menu = await renderApp();

    await userEvent.click(menuToggle(menu));
    await userEvent.click(menuEntry(menu, "Bills"));

    expect(await screen.findByTestId(BILLS_SCREEN_TEST_IDS.titleHeading)).toBeTruthy();
    expect(toggleLabel(menu)).toBe("Expand menu");
  });

  it("collapses and expands with Ctrl + B (US3)", async () => {
    const menu = await renderApp();

    pressCtrlB();
    await waitFor(() => expect(toggleLabel(menu)).toBe("Expand menu"));
    pressCtrlB();

    await waitFor(() => expect(toggleLabel(menu)).toBe("Collapse menu"));
  });

  it("still switches screens with Ctrl + 4 when collapsed", async () => {
    await renderApp();

    pressCtrlB();
    fireEvent.keyDown(window, { key: "4", ctrlKey: true });

    expect(await screen.findByTestId(BILLS_SCREEN_TEST_IDS.titleHeading)).toBeTruthy();
  });

  it("keeps the focus on the toggle after Enter", async () => {
    const menu = await renderApp();
    const toggle = menuToggle(menu);
    toggle.focus();

    await userEvent.keyboard("{Enter}");

    expect(toggle.getAttribute("aria-label")).toBe("Expand menu");
    expect(document.activeElement).toBe(toggle);
  });

  it("keeps the focus on Bills when Ctrl + B folds and unfolds the menu", async () => {
    const menu = await renderApp();
    const bills = menuEntry(menu, "Bills");
    bills.focus();

    pressCtrlB();
    await waitFor(() => expect(toggleLabel(menu)).toBe("Expand menu"));
    expect(document.activeElement).toBe(bills);
    pressCtrlB();

    await waitFor(() => expect(toggleLabel(menu)).toBe("Collapse menu"));
    expect(document.activeElement).toBe(bills);
  });

  it("leaves an open dialog open, with the focus inside it, on Ctrl + B (research O1)", async () => {
    const menu = await renderApp();
    await userEvent.click(menuEntry(menu, "Items"));
    await userEvent.click(await screen.findByTestId(ITEMS_MORE_MENU_TEST_IDS.moreButton));
    await userEvent.click(
      await screen.findByTestIdWithText(ITEMS_MORE_MENU_TEST_IDS.toolItem, "Import"),
    );
    const dialog = await screen.findByTestId(IMPORT_PREVIEW_TEST_IDS.dialog);

    pressCtrlB();

    await waitFor(() => expect(toggleLabel(menu)).toBe("Expand menu"));
    expect(screen.getByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBe(dialog);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });
});
