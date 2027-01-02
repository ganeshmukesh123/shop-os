import userEvent from "@testing-library/user-event";
import type { IItem } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { searchRowOf } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { BILL_LINE_ROW_TEST_IDS } from "../BillLineRow/constants";
import { CUSTOMER_PICKER_TEST_IDS } from "../CustomerPicker/constants";
import { HELD_BILLS_TEST_IDS } from "../HeldBills/constants";
import { SHORTCUT_HELP_TEST_IDS } from "../ShortcutHelp/constants";
import { BILL_SEARCH_BOX_TEST_IDS } from "./components/BillSearchBox/constants";
import { NEW_BILL_SCREEN_TEST_IDS } from "./constants";
import { NewBillScreen } from "./NewBillScreen";

const PIPE: IItem = {
  id: "item-pipe",
  name: "PVC Pipe 1 in",
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 12_000,
  stockMilli: 20_000,
  active: true,
  needsCorrection: false,
};

const ELBOW: IItem = {
  id: "item-elbow",
  name: "PVC Elbow 1 in",
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 4_000,
  stockMilli: 20_000,
  active: true,
  needsCorrection: false,
};

describe("NewBillScreen keyboard shortcuts, tier repricing, and held bills (003 US1)", () => {
  it("opens F1 shortcuts, reprices non-manual lines on F7 party select while keeping manual price badge, and holds/recalls via F3/F4", async () => {
    const heldStore: Array<{
      id: string;
      counterCode: string;
      label: string | null;
      payload: unknown;
      heldAt: number;
    }> = [];

    installFakeShopos({
      "bills.draft.load": () => ({ payload: null }),
      "bills.draft.save": () => ({}),
      "items.search": ({ query }) => ({
        results: query.toLowerCase().includes("elb") ? [searchRowOf(ELBOW)] : [searchRowOf(PIPE)],
      }),
      "parties.search": () => ({
        parties: [
          {
            id: "party-sharma",
            name: "Sharma Builders",
            type: "contractor",
            primaryPhone: "9876543210",
            balancePaise: 0,
            creditLimitPaise: 500_000,
            creditDays: 30,
            isActive: true,
            isOverdue: false,
          },
        ],
      }),
      "bills.price": ({ partyId, lines }) => {
        const isSharma = partyId === "party-sharma";
        return {
          tierCode: isSharma ? "contractor" : "retail",
          lines: lines.map((line) => {
            const isPipe = line.itemId === PIPE.id;
            let basePrice = 4_000;
            if (isPipe) basePrice = isSharma ? 10_500 : 12_000;
            else if (isSharma) basePrice = 3_500;
            let priceSource: "manual" | "party" | "retail" = "retail";
            if (line.isManualPrice) priceSource = "manual";
            else if (isSharma) priceSource = "party";
            return {
              itemId: line.itemId,
              unitPricePaise: line.isManualPrice ? (line.ratePaise ?? basePrice) : basePrice,
              priceSource,
              mrpCapPaise: null,
              costPaise: null,
              guard: "cost_unknown",
              selectedBatchId: null,
              batches: [],
            };
          }),
        };
      },
      "held.list": () => ({ held: [...heldStore] }),
      "held.hold": ({ label, payload }) => {
        const entry = {
          id: `held-${heldStore.length + 1}`,
          counterCode: "C1",
          label: label ?? null,
          payload,
          heldAt: Date.now(),
        };
        heldStore.push(entry);
        return { held: entry, count: heldStore.length };
      },
      "held.recall": ({ id }) => {
        const index = heldStore.findIndex((entry) => entry.id === id);
        const [removed] = heldStore.splice(index, 1);
        return { payload: removed!.payload };
      },
    });

    renderWithTheme(
      <ToastProvider>
        <NewBillScreen />
      </ToastProvider>,
    );

    // 1. F1 opens shortcuts dialog
    await userEvent.keyboard("{F1}");
    expect(await screen.findByTestId(SHORTCUT_HELP_TEST_IDS.dialog)).toBeTruthy();
    await userEvent.click(screen.getByTestId(SHORTCUT_HELP_TEST_IDS.closeButton));

    // 2. Add two items
    const searchInput = screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput);
    await userEvent.type(searchInput, "pip{Enter}");
    await screen.findByTestId(BILL_LINE_ROW_TEST_IDS.rateInput);
    await userEvent.type(searchInput, "elb{Enter}");
    const rateInputs = await screen.findAllByTestId(BILL_LINE_ROW_TEST_IDS.rateInput);
    expect(rateInputs).toHaveLength(2);

    // Override second line manually to ₹39.00 -> shows "Manual price" badge
    await userEvent.clear(rateInputs[1]!);
    await userEvent.type(rateInputs[1]!, "39");
    expect(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.manualPriceBadge)).toBeTruthy();

    // 3. F7 pick Sharma Builders -> first line reprices ₹120 -> ₹105, manual second line stays 39!
    await userEvent.click(screen.getByTestId(NEW_BILL_SCREEN_TEST_IDS.customerButton));
    const partyRow = await screen.findByTestId(CUSTOMER_PICKER_TEST_IDS.partyRow);
    await userEvent.click(partyRow);

    await screen.findByTestIdWithText(NEW_BILL_SCREEN_TEST_IDS.tierBadge, "Contractor");
    const updatedRates = screen.getAllByTestId(
      BILL_LINE_ROW_TEST_IDS.rateInput,
    ) as HTMLInputElement[];
    expect(updatedRates[0]?.value).toBe("105.00");
    expect(updatedRates[1]?.value).toBe("39");

    // 4. Hold bill (F3) -> clears screen, count becomes 1; Recall (F4) -> restores both lines!
    await userEvent.click(screen.getByTestId(NEW_BILL_SCREEN_TEST_IDS.holdButton));
    await screen.findByTestIdWithText(NEW_BILL_SCREEN_TEST_IDS.recallButton, "Held (1) (F4)");
    expect(screen.queryAllByTestId(BILL_LINE_ROW_TEST_IDS.rateInput)).toHaveLength(0);

    await userEvent.click(screen.getByTestId(NEW_BILL_SCREEN_TEST_IDS.recallButton));
    const recallBtn = await screen.findByTestId(HELD_BILLS_TEST_IDS.recallButton);
    await userEvent.click(recallBtn);
    expect(await screen.findAllByTestId(BILL_LINE_ROW_TEST_IDS.rateInput)).toHaveLength(2);
  });
});
