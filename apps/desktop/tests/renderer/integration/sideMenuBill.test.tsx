import { fireEvent, waitFor } from "@testing-library/react";
import { APP_TEST_IDS } from "../../../src/renderer/app/App/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../../src/renderer/features/billing/BillLineRow/constants";
import { screen, within } from "../../helpers/testIdQueries";
import { createItemDirectly, freezeShopClock, installRealShopos } from "../../helpers/realShopos";
import { addToBill, renderShopApp } from "./billingHarness";

/** Anchor switch 6A: pcs at ₹35 with 50 in stock. */
const SWITCH = {
  name: "Anchor switch 6A",
  unit: "pcs",
  pricePaise: 3_500,
  openingQtyMilli: 50_000,
};
const FOLDS = 10;

beforeEach(() => {
  window.localStorage.clear();
  freezeShopClock();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("screen to database: folding the side menu keeps the bill (spec 019 FR-011, SC-003)", () => {
  it("keeps 2 pcs of Anchor switch 6A and the ₹70.00 total after 10 folds", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, SWITCH);
    renderShopApp();
    await addToBill("anc", "Anchor switch 6A", "2");
    const main = screen.getByTestId(APP_TEST_IDS.main);
    await waitFor(() => expect(main.textContent).toContain("₹70.00"));
    const quantityField = within(main).getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput);

    Array.from({ length: FOLDS }).forEach(() => {
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    });

    expect(within(main).getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)).toBe(quantityField);
    expect((quantityField as HTMLInputElement).value).toBe("2");
    expect(main.textContent).toContain("₹70.00");
    expect(realShopos.countRows("bill")).toBe(0);
  });
});
