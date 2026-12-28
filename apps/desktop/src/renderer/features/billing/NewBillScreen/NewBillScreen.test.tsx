import { searchRowOf } from "../../../../../tests/helpers/itemFixtures";
import userEvent from "@testing-library/user-event";
import type { IItem } from "@shopos/core";
import { ToastProvider } from "../../../shared/components/Toast";
import { NewBillScreen } from "./NewBillScreen";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { BILL_SEARCH_BOX_TEST_IDS } from "./components/BillSearchBox/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../BillLineRow/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

const PIPE: IItem = {
  id: "item-1",
  name: "Pipe 20mm",
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 12000,
  stockMilli: 10000,
  active: true,
  needsCorrection: false,
};

const ELBOW: IItem = { ...PIPE, id: "item-2", name: "Pipe elbow", pricePaise: 4500 };

function renderBillScreen() {
  installFakeShopos({
    "bills.draft.load": () => ({ payload: null }),
    "bills.draft.save": () => ({}),
    "items.search": () => ({ results: [searchRowOf(PIPE), searchRowOf(ELBOW)] }),
  });
  return renderWithTheme(
    <ToastProvider>
      <NewBillScreen />
    </ToastProvider>,
  );
}

describe("bill screen: item search dropdown", () => {
  it("lists matches in a styled listbox once two letters are typed", async () => {
    renderBillScreen();

    await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "pi");

    const options = await screen.findAllByTestIdWithRole(BILL_SEARCH_BOX_TEST_IDS.matchOption, {
      role: "option",
    });
    expect(options.map((option) => option.className)).toEqual([
      "shopos-search-result",
      "shopos-search-result",
    ]);
    expect(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.matchesList).className).toBe(
      "shopos-search-results",
    );
  });

  it("marks the highlighted match with aria-selected, so it is not colour alone", async () => {
    renderBillScreen();
    await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "pi");
    await screen.findAllByTestIdWithRole(BILL_SEARCH_BOX_TEST_IDS.matchOption, { role: "option" });

    await userEvent.keyboard("{ArrowDown}");

    const options = screen.getAllByTestIdWithRole(BILL_SEARCH_BOX_TEST_IDS.matchOption, {
      role: "option",
    });
    expect(options.map((option) => option.getAttribute("aria-selected"))).toEqual([
      "false",
      "true",
    ]);
  });

  it("adds the top match to the bill when Enter is pressed", async () => {
    renderBillScreen();

    await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "pi{Enter}");

    expect(await screen.findByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)).toBeTruthy();
  });
});
