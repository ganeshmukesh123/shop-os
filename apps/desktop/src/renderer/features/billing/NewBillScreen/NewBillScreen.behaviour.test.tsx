import { searchRowOf } from "../../../../../tests/helpers/itemFixtures";
import userEvent from "@testing-library/user-event";
import type { IBill, IItem } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { NewBillScreen } from "./NewBillScreen";
import { BILL_SEARCH_BOX_TEST_IDS } from "./components/BillSearchBox/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../BillLineRow/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "./components/BillSummaryPanel/constants";
import { BILL_HEADER_TEST_IDS } from "../BillView/components/BillHeader/constants";
import { TOAST_TEST_IDS } from "../../../shared/components/Toast/constants";
import { RECOVER_DRAFT_DIALOG_TEST_IDS } from "./components/RecoverDraftDialog/constants";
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

const SAVED_BILL: IBill = {
  id: "bill-1",
  number: "C1/26-27/000001",
  seriesCode: "C1",
  seq: 1,
  billDate: "2026-11-15T15:00:00",
  customerName: null,
  docTitle: "Estimate",
  paymentMode: "cash",
  linesTotalPaise: 24000,
  billDiscountPaise: 0,
  roundOffPaise: 0,
  grandTotalPaise: 24000,
  status: "posted",
  cancelReason: null,
  cancelledAt: null,
};

const SAVE_RESULT = { bill: SAVED_BILL, lines: [], negativeStockItems: [] };

const RECOVERED_DRAFT = {
  clientBillId: "client-bill-recovered",
  draft: {
    lines: [
      {
        key: "line-1",
        itemId: "item-1",
        name: "Pipe 20mm",
        unit: "pcs",
        allowsDecimal: false,
        qty: "3",
        rate: "120.00",
        disc: "",
        discMode: "rupees",
      },
    ],
    billDisc: "",
    billDiscMode: "rupees",
  },
  customerName: "",
  paymentMode: "cash",
};

function renderBillScreen(extraHandlers: FakeCommandHandlers = {}) {
  const fake = installFakeShopos({
    "bills.draft.load": () => ({ payload: null }),
    "bills.draft.save": () => ({}),
    "items.search": () => ({ results: [searchRowOf(PIPE)] }),
    ...extraHandlers,
  });
  renderWithTheme(
    <ToastProvider>
      <NewBillScreen />
    </ToastProvider>,
  );
  return fake;
}

async function addPipeWithQuantity(quantityText: string) {
  await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "pi{Enter}");
  const quantityField = await screen.findByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput);
  await userEvent.clear(quantityField);
  await userEvent.type(quantityField, quantityText);
}

const savedBillInputs = (fake: ReturnType<typeof installFakeShopos>) =>
  fake.calls.filter((fakeCall) => fakeCall.commandName === "bills.save");

describe("new bill screen: totals", () => {
  it("shows the total and the grand total of the lines, in rupees", async () => {
    renderBillScreen();

    await addPipeWithQuantity("2");

    const totalLine = screen.getByTestIdWithText(
      BILL_SUMMARY_PANEL_TEST_IDS.linesTotalText,
      (_text, element) => element?.tagName === "SPAN" && element.textContent === "Total: ₹240.00",
    );
    expect(totalLine).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹240.00",
      ),
    ).toBeTruthy();
  });

  it("takes a rupee discount off the grand total", async () => {
    renderBillScreen();
    await addPipeWithQuantity("2");

    await userEvent.type(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.billDiscountInput), "40");

    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹200.00",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(BILL_SUMMARY_PANEL_TEST_IDS.billDiscountText, "-₹40.00"),
    ).toBeTruthy();
  });
});

describe("new bill screen: save", () => {
  it("sends the bill once, with the lines and a clientBillId, then shows the saved bill", async () => {
    const fake = renderBillScreen({ "bills.save": () => SAVE_RESULT });
    await addPipeWithQuantity("2");

    await userEvent.click(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton));

    expect(
      await screen.findByTestIdWithText(
        BILL_HEADER_TEST_IDS.titleHeading,
        /Bill saved: C1\/26-27\/000001/,
      ),
    ).toBeTruthy();
    const sent = savedBillInputs(fake);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.input).toEqual({
      clientBillId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      customerName: undefined,
      paymentMode: "cash",
      billDiscountPaise: 0,
      lines: [{ itemId: "item-1", quantityMilli: 2000, ratePaise: 12000, lineDiscountPaise: 0 }],
    });
  });

  it("saves only once when Save is pressed and then Ctrl+S before the first save finishes", async () => {
    // The test decides when the first save finishes, so Ctrl+S always lands while it is pending.
    let finishFirstSave: (result: typeof SAVE_RESULT) => void = () => undefined;
    const pendingSave = () =>
      new Promise<typeof SAVE_RESULT>((resolve) => {
        finishFirstSave = resolve;
      });
    const fake = renderBillScreen({ "bills.save": pendingSave });
    await addPipeWithQuantity("1");

    await userEvent.click(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton));
    await userEvent.keyboard("{Control>}s{/Control}");
    const callsWhilePending = savedBillInputs(fake).length;
    finishFirstSave(SAVE_RESULT);

    expect(callsWhilePending).toBe(1);
    expect(
      await screen.findByTestIdWithText(BILL_HEADER_TEST_IDS.titleHeading, /Bill saved/),
    ).toBeTruthy();
    expect(savedBillInputs(fake)).toHaveLength(1);
  });

  it("shows the reason in an error toast and keeps the bill when the save fails", async () => {
    const failingSave = () => {
      throw Object.assign(new Error("The disk is full"), { code: "WRITE_FAILED" });
    };
    renderBillScreen({ "bills.save": failingSave });
    await addPipeWithQuantity("2");

    await userEvent.click(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton));

    expect((await screen.findByTestId(TOAST_TEST_IDS.message)).textContent).toBe(
      "Error The disk is full",
    );
    expect(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)).toBeTruthy();
  });
});

describe("new bill screen: an unsaved bill from before", () => {
  const draftHandlers: FakeCommandHandlers = {
    "bills.draft.load": () => ({ payload: RECOVERED_DRAFT }),
  };

  it("offers the unsaved bill and puts its lines back when Continue is chosen", async () => {
    renderBillScreen(draftHandlers);

    expect(
      await screen.findByTestIdWithText(
        RECOVER_DRAFT_DIALOG_TEST_IDS.titleHeading,
        "Unsaved bill found",
      ),
    ).toBeTruthy();
    await userEvent.click(screen.getByTestId(RECOVER_DRAFT_DIALOG_TEST_IDS.continueButton));

    const quantityField = await screen.findByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput);
    expect((quantityField as HTMLInputElement).value).toBe("3");
    expect(
      screen.queryByTestIdWithText(
        RECOVER_DRAFT_DIALOG_TEST_IDS.titleHeading,
        "Unsaved bill found",
      ),
    ).toBeNull();
  });

  it("throws the unsaved bill away when Discard is chosen", async () => {
    const fake = renderBillScreen(draftHandlers);
    await screen.findByTestIdWithText(
      RECOVER_DRAFT_DIALOG_TEST_IDS.titleHeading,
      "Unsaved bill found",
    );

    await userEvent.click(screen.getByTestId(RECOVER_DRAFT_DIALOG_TEST_IDS.discardButton));

    expect(
      screen.queryByTestIdWithText(
        RECOVER_DRAFT_DIALOG_TEST_IDS.titleHeading,
        "Unsaved bill found",
      ),
    ).toBeNull();
    expect(screen.queryByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput)).toBeNull();
    const clearedDraft = fake.calls.find((fakeCall) => fakeCall.commandName === "bills.draft.save");
    expect(clearedDraft?.input).toEqual({ payload: null });
  });
});
