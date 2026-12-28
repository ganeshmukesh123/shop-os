import { fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installFakeShopos, type FakeCommandHandlers } from "../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../shared/components/Toast";
import { App } from "./App";
import { NEW_BILL_SCREEN_TEST_IDS } from "../../features/billing/NewBillScreen/constants";
import { SIDE_MENU_TEST_IDS } from "../SideMenu/constants";
import { ITEMS_SCREEN_TEST_IDS } from "../../features/inventory/ItemsScreen/constants";
import { BILLS_SCREEN_TEST_IDS } from "../../features/bills/BillsScreen/constants";
import { screen } from "../../../../tests/helpers/testIdQueries";

function renderApp(handlers: FakeCommandHandlers = {}) {
  installFakeShopos({
    "settings.clockCheck": () => ({ warnings: [] }),
    "items.list": () => ({ items: [], total: 0 }),
    "bills.draft.load": () => ({ payload: null }),
    ...handlers,
  });
  renderWithTheme(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );
}

const currentPage = () =>
  screen.getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, { role: "button", current: "page" })
    .textContent;

describe("App navigation (keyboard first: Ctrl+1 to Ctrl+3)", () => {
  it("opens on New bill", async () => {
    renderApp();

    expect(await screen.findByTestId(NEW_BILL_SCREEN_TEST_IDS.titleHeading)).toBeTruthy();
    expect(currentPage()).toBe("New bill");
  });

  it("switches screens with Ctrl+1, Cmd+3 and Ctrl+2", async () => {
    renderApp();

    fireEvent.keyDown(window, { key: "1", ctrlKey: true });
    expect(await screen.findByTestId(ITEMS_SCREEN_TEST_IDS.titleHeading)).toBeTruthy();
    fireEvent.keyDown(window, { key: "3", metaKey: true });
    await waitFor(() => expect(currentPage()).toBe("Settings"));
    fireEvent.keyDown(window, { key: "2", ctrlKey: true });

    expect(await screen.findByTestId(NEW_BILL_SCREEN_TEST_IDS.titleHeading)).toBeTruthy();
  });

  it("opens the Bills screen with Ctrl+4", async () => {
    renderApp();

    fireEvent.keyDown(window, { key: "4", ctrlKey: true });

    expect(await screen.findByTestId(BILLS_SCREEN_TEST_IDS.titleHeading)).toBeTruthy();
    expect(currentPage()).toBe("Bills");
  });

  it("ignores a number without Ctrl, and Ctrl with a key that is not a screen", async () => {
    renderApp();
    await screen.findByTestId(NEW_BILL_SCREEN_TEST_IDS.titleHeading);

    fireEvent.keyDown(window, { key: "1" });
    fireEvent.keyDown(window, { key: "9", ctrlKey: true });

    expect(currentPage()).toBe("New bill");
  });

  it("switches screens from the side menu", async () => {
    renderApp();

    await userEvent.click(
      screen.getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, { role: "button", name: "Items" }),
    );

    expect(await screen.findByTestId(ITEMS_SCREEN_TEST_IDS.titleHeading)).toBeTruthy();
    expect(currentPage()).toBe("Items");
  });
});

describe("App side menu width", () => {
  it("keeps its width when a wide screen pushes against it (it does not shrink)", async () => {
    renderApp();

    const sideMenu = await screen.findByTestId(SIDE_MENU_TEST_IDS.nav);

    expect(sideMenu.className).toContain("rt-r-fs-0");
  });
});

describe("App correction count (US-1: negative stock needs a correction)", () => {
  it("shows how many items need a stock correction beside Items", async () => {
    renderApp({ "items.list": () => ({ items: [], total: 3 }) });

    expect(
      await screen.findByTestIdWithText(SIDE_MENU_TEST_IDS.countBadge, "3 Needs correction"),
    ).toBeTruthy();
  });

  it("still opens when the count cannot be read", async () => {
    renderApp({
      "items.list": () => {
        throw new Error("database is busy");
      },
    });

    expect(await screen.findByTestId(NEW_BILL_SCREEN_TEST_IDS.titleHeading)).toBeTruthy();
    expect(screen.queryByText(/Needs correction/)).toBeNull();
  });
});
