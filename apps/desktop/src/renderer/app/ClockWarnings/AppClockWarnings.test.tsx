import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../tests/helpers/renderWithTheme";
import { App } from "../App";
import { ToastProvider } from "../../shared/components/Toast";
import { CLOCK_WARNINGS_TEST_IDS } from "./constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "../../features/billing/NewBillScreen/components/BillSearchBox/constants";
import { SIDE_MENU_TEST_IDS } from "../SideMenu/constants";
import { screen } from "../../../../tests/helpers/testIdQueries";

function renderApp(warnings: ("TIME_ZONE_DIFFERS" | "CLOCK_BEFORE_LAST_BILL")[]) {
  installFakeShopos({
    "settings.clockCheck": () => ({ warnings }),
    "items.list": () => ({ items: [], total: 0 }),
    "bills.draft.load": () => ({ payload: null }),
  });
  renderWithTheme(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );
}

describe("the clock warning in the app shell (task T080, FR-019a)", () => {
  it("shows a warning with its word above the screen, and billing stays open", async () => {
    renderApp(["CLOCK_BEFORE_LAST_BILL"]);

    const warning = await screen.findByTestIdWithText(
      CLOCK_WARNINGS_TEST_IDS.warningMessage,
      "Check the clock",
    );

    expect(warning.closest("[role=alert]")?.textContent).toContain("earlier than your last bill");
    // The bill search box exists only on the billing screen, so it proves billing is still usable.
    expect(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput)).toBeTruthy();
  });

  it("shows nothing when the clock and the time zone are fine", async () => {
    renderApp([]);

    await screen.findByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, {
      role: "button",
      name: "Settings",
    });

    expect(
      screen.queryByTestIdWithText(CLOCK_WARNINGS_TEST_IDS.warningMessage, "Check the clock"),
    ).toBeNull();
    expect(
      screen.queryByTestIdWithText(CLOCK_WARNINGS_TEST_IDS.warningMessage, "Time zone differs"),
    ).toBeNull();
  });

  it("is still there on another screen, so it is not missed", async () => {
    renderApp(["TIME_ZONE_DIFFERS"]);
    await screen.findByTestIdWithText(CLOCK_WARNINGS_TEST_IDS.warningMessage, "Time zone differs");

    await userEvent.click(
      screen.getByTestIdWithRole(SIDE_MENU_TEST_IDS.entryButton, { role: "button", name: "Items" }),
    );

    expect(
      await screen.findByTestIdWithText(
        CLOCK_WARNINGS_TEST_IDS.warningMessage,
        "Time zone differs",
      ),
    ).toBeTruthy();
  });
});
