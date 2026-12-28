import userEvent from "@testing-library/user-event";
import type { IItem } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem, searchRowOf } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { NewBillScreen } from "./NewBillScreen";
import { BILL_SEARCH_BOX_TEST_IDS } from "./components/BillSearchBox/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../BillLineRow/constants";
import { BARCODE_CHOOSER_TEST_IDS } from "../BarcodeChooser/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T052 (EC-07): a scanned code on one item adds it; on two, a chooser opens. */
const ELBOW = buildItem({ id: "elbow", name: "Elbow 1 inch", pricePaise: 4_500 });
const GREY = buildItem({ id: "elbow-grey", name: "Elbow 1 inch grey", pricePaise: 5_000 });
const CODE = "8901234567890";

function renderBill(onCode: IItem[], searchRows: IItem[] = []) {
  const fake = installFakeShopos({
    "bills.draft.load": () => ({ payload: null }),
    "bills.draft.save": () => ({}),
    "items.search": () => ({ results: searchRows.map(searchRowOf) }),
    "items.lookupBarcode": () => ({ variants: onCode }),
  });
  renderWithTheme(
    <ToastProvider>
      <NewBillScreen />
    </ToastProvider>,
  );
  return fake;
}

const scan = (text: string) =>
  userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), `${text}{Enter}`);

describe("bill screen: scanned codes (spec 002 T052)", () => {
  it("adds the one item a scanned code is on", async () => {
    const fake = renderBill([ELBOW]);

    await scan(CODE);

    expect(
      await screen.findByTestIdWithText(BILL_LINE_ROW_TEST_IDS.nameCell, "Elbow 1 inch"),
    ).toBeTruthy();
    expect(fake.calls.find((call) => call.commandName === "items.lookupBarcode")?.input).toEqual({
      code: CODE,
    });
  });

  it("asks which item when the code is on two, and bills the one chosen", async () => {
    renderBill([ELBOW, GREY]);

    await scan(CODE);
    const chooser = await screen.findByTestIdWithRole(BARCODE_CHOOSER_TEST_IDS.dialog, {
      role: "dialog",
      name: uiText.bill.barcode.title.replace("{code}", CODE),
    });
    await userEvent.click(
      screen.getByTestIdWithRole(BARCODE_CHOOSER_TEST_IDS.itemButton, {
        role: "button",
        name: /Elbow 1 inch grey/,
      }),
    );

    expect(chooser.isConnected).toBe(false);
    expect(
      await screen.findByTestIdWithText(BILL_LINE_ROW_TEST_IDS.nameCell, "Elbow 1 inch grey"),
    ).toBeTruthy();
  });

  it("falls back to the search when no item has that code", async () => {
    renderBill([], [ELBOW]);

    await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "elbow1");
    await screen.findByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption);
    await userEvent.keyboard("{Enter}");

    expect(
      await screen.findByTestIdWithText(BILL_LINE_ROW_TEST_IDS.nameCell, "Elbow 1 inch"),
    ).toBeTruthy();
  });
});
