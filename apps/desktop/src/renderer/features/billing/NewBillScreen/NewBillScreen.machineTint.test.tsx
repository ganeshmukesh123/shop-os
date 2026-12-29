import userEvent from "@testing-library/user-event";
import type { BillsSaveInput, IFamilyDetail, IItemSearchRow, IVariant } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { TINT_DESK_TEST_IDS } from "../TintDesk/constants";
import { CHOICE_LIST_TEST_IDS } from "../TintPicker/components/ChoiceList/constants";
import { NewBillScreen } from "./NewBillScreen";
import { BILL_SEARCH_BOX_TEST_IDS } from "./components/BillSearchBox/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "./components/BillSummaryPanel/constants";
import { NEW_BILL_SCREEN_TEST_IDS } from "./constants";

const PASTEL = {
  id: "pastel-4l",
  familyId: "royale",
  displayName: "Royale Pastel 4 L",
  axes: { base_type: "Pastel", pack_size: "4 L" },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 145_000,
  stockMilli: 10_000,
  isActive: true,
  mergedIntoId: null,
} as unknown as IVariant;

const ROYALE_ROW: IItemSearchRow = {
  kind: "family",
  familyKind: "base_paint",
  id: "royale",
  displayName: "Royale",
  matchedBy: "whole_word",
  stockMilli: 10_000,
  pricePaise: 145_000,
  item: null,
};

function setupSamePackBill() {
  const fake = installFakeShopos({
    "bills.draft.load": () => ({ payload: null }),
    "bills.draft.save": () => ({}),
    "items.search": () => ({ results: [ROYALE_ROW] }),
    "catalogue.brands.list": () => ({ brands: [{ id: "brand-ap", name: "Asian Paints" }] }),
    "tint.machine.lastPrice": () => ({ amountPaise: 165_000, billDate: "2026-12-20" }),
    "families.get": () => ({ variants: [PASTEL] }) as unknown as IFamilyDetail,
    "tint.shades.search": () => ({
      shades: [
        {
          id: "shade-7241",
          shadeCode: "7241",
          shadeName: "Magnolia Mist",
          brandId: "brand-ap",
          brandName: "Asian Paints",
          shadeCard: null,
          source: "library",
          customerLabel: null,
          siteLabel: null,
        },
      ],
    }),
    "bills.save": () => {
      throw Object.assign(new Error("stop here"), { code: "INTERNAL" });
    },
  });
  const view = renderWithTheme(
    <ToastProvider>
      <NewBillScreen />
    </ToastProvider>,
  );
  return { fake, view };
}

async function addMachineTintedCan() {
  await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "royale");
  await userEvent.click(await screen.findByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption));
  await userEvent.click(await screen.findByTestId(TINT_DESK_TEST_IDS.shadeOption));
  await screen.findByTestId(TINT_DESK_TEST_IDS.lastPriceHint);
  await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.addToBillButton));
}

async function addPlainCan() {
  await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "royale");
  await userEvent.click(await screen.findByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption));
  await screen.findByTestId(CHOICE_LIST_TEST_IDS.choiceOption);
  await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.modePlain));
  await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.addToBillButton));
}

describe("NewBillScreen: machine tint and plain can billing (spec 020 M3)", () => {
  it("saves separate tinted and plain lines for the same pack regardless of addition order", async () => {
    const first = setupSamePackBill();
    await addMachineTintedCan();
    await addPlainCan();
    await userEvent.click(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton));
    const tintedFirstSent = first.fake.calls.find((call) => call.commandName === "bills.save")!
      .input as BillsSaveInput;
    expect(tintedFirstSent.lines).toEqual([
      {
        itemId: "pastel-4l",
        quantityMilli: 1_000,
        ratePaise: 165_000,
        lineDiscountPaise: 0,
        machineTint: { shadeId: "shade-7241" },
      },
      {
        itemId: "pastel-4l",
        quantityMilli: 1_000,
        ratePaise: 145_000,
        lineDiscountPaise: 0,
      },
    ]);
    first.view.unmount();

    const second = setupSamePackBill();
    await addPlainCan();
    await addMachineTintedCan();
    await userEvent.click(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton));
    const plainFirstSent = second.fake.calls.find((call) => call.commandName === "bills.save")!
      .input as BillsSaveInput;
    expect(plainFirstSent.lines).toEqual([
      {
        itemId: "pastel-4l",
        quantityMilli: 1_000,
        ratePaise: 145_000,
        lineDiscountPaise: 0,
      },
      {
        itemId: "pastel-4l",
        quantityMilli: 1_000,
        ratePaise: 165_000,
        lineDiscountPaise: 0,
        machineTint: { shadeId: "shade-7241" },
      },
    ]);
  });

  it("opens TintDesk from a single-variant base_paint row and closes Tint only on cancel", async () => {
    const variantRow: IItemSearchRow = {
      kind: "variant",
      familyKind: "base_paint",
      id: "pastel-4l",
      displayName: "Royale Pastel 4 L",
      matchedBy: "whole_word",
      stockMilli: 10_000,
      pricePaise: 145_000,
      item: {
        id: "pastel-4l",
        familyId: "royale",
        name: "Royale Pastel 4 L",
        unit: "pcs",
        allowsDecimal: false,
        pricePaise: 145_000,
        stockMilli: 10_000,
        active: true,
        needsCorrection: false,
      },
    };
    const fake = installFakeShopos({
      "bills.draft.load": () => ({ payload: null }),
      "bills.draft.save": () => ({}),
      "items.search": () => ({ results: [variantRow] }),
      "catalogue.brands.list": () => ({ brands: [] }),
      "tint.machine.lastPrice": () => null,
      "tint.shades.search": () => ({ shades: [] }),
      "families.get": () => ({ variants: [PASTEL] }) as unknown as IFamilyDetail,
    });
    renderWithTheme(
      <ToastProvider>
        <NewBillScreen />
      </ToastProvider>,
    );

    await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "royale");
    await userEvent.click(await screen.findByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption));
    expect(await screen.findByTestId(TINT_DESK_TEST_IDS.dialog)).toBeTruthy();
    expect(fake.calls.find((call) => call.commandName === "families.get")?.input).toEqual({
      id: "royale",
    });
    await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.cancelButton));
    expect(screen.queryByTestId(TINT_DESK_TEST_IDS.dialog)).toBeNull();

    await userEvent.click(screen.getByTestId(NEW_BILL_SCREEN_TEST_IDS.tintOnlyButton));
    expect(await screen.findByTestId(TINT_DESK_TEST_IDS.dialog)).toBeTruthy();
    await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.cancelButton));
    expect(screen.queryByTestId(TINT_DESK_TEST_IDS.dialog)).toBeNull();
  });
});
