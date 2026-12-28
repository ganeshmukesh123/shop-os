import { searchRowOf } from "../../../../../tests/helpers/itemFixtures";
import userEvent from "@testing-library/user-event";
import type { IItem, IShopProfile } from "@shopos/core";
import { ToastProvider } from "../../../shared/components/Toast";
import { NewBillScreen } from "./NewBillScreen";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { BILL_SEARCH_BOX_TEST_IDS } from "./components/BillSearchBox/constants";
import { ROUND_OFF_LINE_TEST_IDS } from "../RoundOffLine/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "./components/BillSummaryPanel/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

// One pipe at ₹849.60: the saved bill is ₹850.00 with a round-off of +₹0.40 (FR-010a).
const PIPE: IItem = {
  id: "item-1",
  name: "Pipe 20mm",
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 84960,
  stockMilli: 10000,
  active: true,
  needsCorrection: false,
};

const SHOP_PROFILE: IShopProfile = {
  name: "Prabhat Hardware",
  address: "",
  phone: "",
  seriesCode: "C1",
  numberTemplate: "{series}/{fy}/{seq}",
  footer: "",
  receiptWidth: "80mm",
  backupFolder: "",
  docTitle: "Estimate",
  roundBillTotal: true,
  timeZone: "Asia/Kolkata",
};

async function addOnePipe(profile: IShopProfile) {
  installFakeShopos({
    "bills.draft.load": () => ({ payload: null }),
    "bills.draft.save": () => ({}),
    "items.search": () => ({ results: [searchRowOf(PIPE)] }),
    "settings.get": () => profile,
  });
  renderWithTheme(
    <ToastProvider>
      <NewBillScreen />
    </ToastProvider>,
  );
  await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "pi");
  await userEvent.click(await screen.findByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption));
}

describe("new bill screen: the total the cashier collects matches the saved bill", () => {
  it("shows the round-off and the rounded grand total when rounding is on", async () => {
    await addOnePipe(SHOP_PROFILE);

    expect(
      await screen.findByTestIdWithText(ROUND_OFF_LINE_TEST_IDS.roundOffText, "Round off: +₹0.40"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹850.00",
      ),
    ).toBeTruthy();
  });

  it("shows the exact total and no round-off line when the shop turns rounding off", async () => {
    await addOnePipe({ ...SHOP_PROFILE, roundBillTotal: false });

    expect(
      await screen.findByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹849.60",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Round off/)).toBeNull();
  });
});
