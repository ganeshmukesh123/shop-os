import userEvent from "@testing-library/user-event";
import type {
  BillsSaveInput,
  IFamilyDetail,
  IItemSearchRow,
  ITintResolved,
  IVariant,
} from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { NewBillScreen } from "./NewBillScreen";
import { BILL_SEARCH_BOX_TEST_IDS } from "./components/BillSearchBox/constants";
import { TINT_DESK_TEST_IDS } from "../TintDesk/constants";
import { SHADE_FINDER_TEST_IDS } from "../TintPicker/components/ShadeFinder/constants";
import { CHOICE_LIST_TEST_IDS } from "../TintPicker/components/ChoiceList/constants";
import { MIX_PANEL_TEST_IDS } from "../TintPicker/components/MixPanel/constants";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "./components/BillSummaryPanel/constants";
import { BILL_LINE_ROW_TEST_IDS } from "../BillLineRow/constants";
import { NEW_BILL_SCREEN_TEST_IDS } from "./constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T064: a base paint in the bill search opens the tinting desk; the can is billed tinted. */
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
const RESOLVED = {
  baseVariant: PASTEL,
  formula: { id: "sky-v1", shadeId: "sky", baseVariantId: "pastel-4l", version: 1, lines: [] },
  lines: [{ colorantVariantId: "blue", name: "Blue", qtyMilli: 12_500, stockMilli: 980_000 }],
  unitPricePaise: 151_000,
  chargePaise: 6_000,
  costPaise: null,
} satisfies ITintResolved;

describe("bill screen: tinted paint (spec 002 T064)", () => {
  it("opens the tinting desk for a base paint and saves the can with its formula", async () => {
    const fake = installFakeShopos({
      "bills.draft.load": () => ({ payload: null }),
      "bills.draft.save": () => ({}),
      "items.search": () => ({ results: [ROYALE_ROW] }),
      "catalogue.brands.list": () => ({ brands: [] }),
      "tint.machine.lastPrice": () => null,
      "families.get": () => ({ variants: [PASTEL] }) as unknown as IFamilyDetail,
      "tint.shades.search": () => ({
        shades: [
          {
            id: "sky",
            shadeCode: "C-0001",
            shadeName: "Sky Blue",
            brandId: null,
            shadeCard: null,
            source: "custom",
            customerLabel: "Sharma",
            siteLabel: null,
          },
        ],
      }),
      "tint.resolve": () => RESOLVED,
      "bills.save": () => {
        throw Object.assign(new Error("stop here"), { code: "INTERNAL" });
      },
    });
    renderWithTheme(
      <ToastProvider>
        <NewBillScreen />
      </ToastProvider>,
    );

    await userEvent.type(screen.getByTestId(BILL_SEARCH_BOX_TEST_IDS.searchInput), "royale");
    await userEvent.click(await screen.findByTestId(BILL_SEARCH_BOX_TEST_IDS.matchOption));
    await userEvent.click(await screen.findByTestId(TINT_DESK_TEST_IDS.mixByFormulaButton));
    await userEvent.type(await screen.findByTestId(SHADE_FINDER_TEST_IDS.searchInput), "sky");
    await userEvent.click(
      await screen.findByTestIdWithRole(CHOICE_LIST_TEST_IDS.choiceOption, {
        role: "radio",
        name: /Sky Blue/,
      }),
    );
    await userEvent.click(
      screen.getByTestIdWithRole(CHOICE_LIST_TEST_IDS.choiceOption, {
        role: "radio",
        name: "Royale Pastel 4 L",
      }),
    );
    await userEvent.click(await screen.findByTestId(MIX_PANEL_TEST_IDS.addToBillButton));
    await userEvent.click(await screen.findByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton));

    expect(
      await screen.findByTestIdWithText(BILL_LINE_ROW_TEST_IDS.tintText, "Sky Blue: Blue 12.5 ml"),
    ).toBeTruthy();
    const sent = fake.calls.find((call) => call.commandName === "bills.save")!
      .input as BillsSaveInput;
    expect(sent.lines).toEqual([
      {
        itemId: "pastel-4l",
        quantityMilli: 1_000,
        ratePaise: 151_000,
        lineDiscountPaise: 0,
        tint: { formulaId: "sky-v1" },
      },
    ]);
  });

  it("opens Tint only from the header and saves a machine-tinted service line", async () => {
    const fake = installFakeShopos({
      "bills.draft.load": () => ({ payload: null }),
      "bills.draft.save": () => ({}),
      "catalogue.brands.list": () => ({ brands: [{ id: "brand-ap", name: "Asian Paints" }] }),
      "tint.machine.lastPrice": () => null,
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
    renderWithTheme(
      <ToastProvider>
        <NewBillScreen />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByTestId(NEW_BILL_SCREEN_TEST_IDS.tintOnlyButton));
    await userEvent.click(await screen.findByTestId(TINT_DESK_TEST_IDS.shadeOption));
    await userEvent.type(screen.getByTestId(TINT_DESK_TEST_IDS.amountInput), "180");
    await userEvent.click(screen.getByTestId(TINT_DESK_TEST_IDS.addToBillButton));
    await userEvent.click(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton));

    const sent = fake.calls.find((call) => call.commandName === "bills.save")!
      .input as BillsSaveInput;
    expect(sent.lines).toEqual([
      {
        itemId: "tinting",
        quantityMilli: 1_000,
        ratePaise: 18_000,
        lineDiscountPaise: 0,
        machineTint: { shadeId: "shade-7241" },
      },
    ]);
  });
});
