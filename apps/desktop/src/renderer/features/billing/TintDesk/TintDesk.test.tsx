import userEvent from "@testing-library/user-event";
import { TINTING_SYSTEM_KEY, type IFamilyDetail, type IVariant } from "@shopos/core";
import { ApiError } from "../../../shared/api/api";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { TintedNote } from "../BillView/components/BillLinesTable/components/TintedNote";
import { TINTED_NOTE_TEST_IDS } from "../BillView/components/BillLinesTable/components/TintedNote/constants";
import { CHOICE_LIST_TEST_IDS } from "../TintPicker/components/ChoiceList/constants";
import { MachineAmountField } from "./MachineAmountField";
import { TintDesk } from "./TintDesk";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";

/** Spec 020 M3 (T025–T027, T030, T034, T039): TintDesk US1–US4 component & hook tests. */
const APEX_4L = {
  id: "apex-4l",
  familyId: "apex",
  displayName: "Apex Ultima Base 1 4 L",
  axes: { base_type: "Base 1", pack_size: "4 L" },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 120_000,
  stockMilli: 10_000,
  isActive: true,
  mergedIntoId: null,
} as unknown as IVariant;

const BRANDS = [{ id: "brand-ap", name: "Asian Paints" }];
const SHADE_7241 = {
  id: "shade-7241",
  shadeCode: "7241",
  shadeName: "Magnolia Mist",
  brandId: "brand-ap",
  brandName: "Asian Paints",
  shadeCard: null,
  source: "library" as const,
  customerLabel: null,
  siteLabel: null,
  lastAmountPaise: 145_000,
  hasFormula: false,
};

function setupDeskMocks(overrides: Parameters<typeof installFakeShopos>[0] = {}) {
  return installFakeShopos({
    "families.get": () => ({ variants: [APEX_4L] }) as unknown as IFamilyDetail,
    "catalogue.brands.list": () => ({ brands: BRANDS }),
    "tint.shades.search": () => ({ shades: [SHADE_7241] }),
    "tint.machine.lastPrice": () => ({ amountPaise: 145_000, billDate: "2026-12-20" }),
    ...overrides,
  });
}

describe("TintDesk (spec 020 M3 US1–US4)", () => {
  it("pre-fills last machine price, warns below plain price without blocking, and adds tinted can", async () => {
    setupDeskMocks();
    const onAddTinted = vi.fn();
    renderWithTheme(
      <TintDesk
        familyId="apex"
        title="Apex Ultima"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={onAddTinted}
      />,
    );

    await userEvent.click(await screen.findByTestId(TEST_IDS.shadeOption));
    expect(await screen.findByTestId(TEST_IDS.lastPriceHint)).toBeTruthy();
    const amountInput = screen.getByTestId(TEST_IDS.amountInput) as HTMLInputElement;
    expect(amountInput.value).toBe("1450.00");

    // Override below plain can price (₹1,200): warns without blocking
    await userEvent.clear(amountInput);
    await userEvent.type(amountInput, "1100");
    expect(await screen.findByTestId(TEST_IDS.belowPlainWarning)).toBeTruthy();

    await userEvent.click(screen.getByTestId(TEST_IDS.addToBillButton));
    expect(onAddTinted).toHaveBeenCalledWith(
      expect.objectContaining({ id: "apex-4l" }),
      expect.objectContaining({
        machineTint: { shadeId: "shade-7241" },
        ratePaise: 110_000,
      }),
    );
  });

  it("supports Plain can mode and Tint only mode (with no below-plain warning)", async () => {
    setupDeskMocks({ "tint.machine.lastPrice": () => null });
    const onAddPlain = vi.fn();
    const onAddTinted = vi.fn();
    const { unmount } = renderWithTheme(
      <TintDesk
        familyId="apex"
        title="Apex Ultima"
        onClose={vi.fn()}
        onAddPlain={onAddPlain}
        onAddTinted={onAddTinted}
      />,
    );

    await screen.findByTestId(CHOICE_LIST_TEST_IDS.choiceOption);
    await userEvent.click(screen.getByTestId(TEST_IDS.modePlain));
    await userEvent.click(screen.getByTestId(TEST_IDS.addToBillButton));
    expect(onAddPlain).toHaveBeenCalledWith(expect.objectContaining({ id: "apex-4l" }));
    unmount();

    // Direct Tint only mode (no base can)
    renderWithTheme(
      <TintDesk
        initialMode="tint_only"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={onAddTinted}
      />,
    );
    await userEvent.click(await screen.findByTestId(TEST_IDS.shadeOption));
    await userEvent.type(screen.getByTestId(TEST_IDS.amountInput), "180");
    expect(screen.queryByTestId(TEST_IDS.belowPlainWarning)).toBeNull();
    await userEvent.click(screen.getByTestId(TEST_IDS.addToBillButton));
    expect(onAddTinted).toHaveBeenCalledWith(
      expect.objectContaining({ id: TINTING_SYSTEM_KEY, name: "Tinting" }),
      expect.objectContaining({ machineTint: { shadeId: "shade-7241" }, ratePaise: 18_000 }),
    );
  });

  it("adds a missing shade inline and auto-selects existing shade on SHADE_EXISTS", async () => {
    setupDeskMocks({
      "tint.shades.search": () => ({ shades: [] }),
      "tint.machine.lastPrice": () => null,
      "tint.shades.add": () => ({
        shade: {
          id: "shade-new",
          brandId: "brand-ap",
          brandName: "Asian Paints",
          code: "8812",
          name: "Ivory Dew",
        },
      }),
    });
    const onAddTinted = vi.fn();
    renderWithTheme(
      <TintDesk
        initialMode="tint_only"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={onAddTinted}
      />,
    );

    await userEvent.click(screen.getByTestId(TEST_IDS.openAddShadeButton));
    await userEvent.type(screen.getByTestId(TEST_IDS.addShadeCodeInput), "8812");
    await userEvent.type(screen.getByTestId(TEST_IDS.addShadeNameInput), "Ivory Dew");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveShadeButton));

    await userEvent.type(screen.getByTestId(TEST_IDS.amountInput), "200");
    await userEvent.click(screen.getByTestId(TEST_IDS.addToBillButton));
    expect(onAddTinted).toHaveBeenCalledWith(
      expect.objectContaining({ id: TINTING_SYSTEM_KEY }),
      expect.objectContaining({ machineTint: { shadeId: "shade-new" }, ratePaise: 20_000 }),
    );
  });

  it("auto-selects existing shade on SHADE_EXISTS, shows inline errors, and handles cancel", async () => {
    setupDeskMocks({
      "tint.shades.search": () => ({ shades: [] }),
      "tint.machine.lastPrice": () => null,
      "tint.shades.add": () => {
        throw new ApiError("SHADE_EXISTS", "Shade already exists", {
          shade: {
            id: "shade-existing",
            brandId: "brand-ap",
            brandName: "Asian Paints",
            code: "7241",
            name: "7241",
          },
        });
      },
    });
    const onAddTinted = vi.fn();
    renderWithTheme(
      <TintDesk
        initialMode="tint_only"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={onAddTinted}
      />,
    );

    await userEvent.type(screen.getByTestId(TEST_IDS.shadeSearchInput), "7241");
    await userEvent.click(screen.getByTestId(TEST_IDS.openAddShadeButton));
    await userEvent.click(screen.getByTestId(TEST_IDS.saveShadeButton));

    expect(await screen.findByTestId(TEST_IDS.addShadeNotice)).toBeTruthy();
    await userEvent.type(screen.getByTestId(TEST_IDS.amountInput), "150");
    await userEvent.click(screen.getByTestId(TEST_IDS.addToBillButton));
    expect(onAddTinted).toHaveBeenCalledWith(
      expect.objectContaining({ id: TINTING_SYSTEM_KEY }),
      expect.objectContaining({ machineTint: { shadeId: "shade-existing" }, ratePaise: 15_000 }),
    );
  });

  it("reports missing brand, server errors on inline add, load errors, and Mix by formula action", async () => {
    setupDeskMocks({
      "families.get": () => {
        throw new Error("Could not load family packs");
      },
      "catalogue.brands.list": () => ({ brands: [] }),
      "tint.shades.search": () => {
        throw new Error("Search unavailable");
      },
    });
    const onOpenFormula = vi.fn();
    const { unmount } = renderWithTheme(
      <TintDesk
        familyId="apex"
        title="Apex Ultima"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={vi.fn()}
        onOpenFormula={onOpenFormula}
      />,
    );

    expect(await screen.findByTestId(TEST_IDS.errorMessage)).toBeTruthy();
    await userEvent.click(screen.getByTestId(TEST_IDS.openAddShadeButton));
    await userEvent.click(screen.getByTestId(TEST_IDS.saveShadeButton));
    expect(await screen.findByTestId(TEST_IDS.addShadeError)).toBeTruthy();
    await userEvent.click(screen.getByTestId(TEST_IDS.cancelShadeButton));
    await userEvent.click(screen.getByTestId(TEST_IDS.mixByFormulaButton));
    expect(onOpenFormula).toHaveBeenCalledTimes(1);
    unmount();

    // Server error when saving a new shade with a valid brand
    setupDeskMocks({
      "tint.shades.search": () => ({ shades: [] }),
      "tint.shades.add": () => {
        throw new ApiError("INVALID_SHADE_CODE", "Enter a valid shade code");
      },
    });
    renderWithTheme(
      <TintDesk
        initialMode="tint_only"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByTestId(TEST_IDS.openAddShadeButton));
    await userEvent.click(screen.getByTestId(TEST_IDS.saveShadeButton));
    expect(await screen.findByTestId(TEST_IDS.addShadeError)).toBeTruthy();
  });

  it("renders amount validation error and machine shade TintedNote variants", () => {
    const { rerender } = renderWithTheme(
      <MachineAmountField
        value="0"
        isTintOnly={false}
        lastPrice={null}
        plainCanPricePaise={120_000}
        amountPaise={0}
        isBelowPlainPrice={false}
        showError
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId(TEST_IDS.amountError)).toBeTruthy();

    rerender(<TintedNote shade={{ brand: "Asian Paints", code: "7241", name: "Magnolia Mist" }} />);
    expect(screen.getByTestId(TINTED_NOTE_TEST_IDS.mixText).textContent).toBe(
      "Asian Paints 7241 — Magnolia Mist",
    );

    rerender(<TintedNote shade={{ brand: "Asian Paints", code: "7241", name: "7241" }} />);
    expect(screen.getByTestId(TINTED_NOTE_TEST_IDS.mixText).textContent).toBe("Asian Paints 7241");
  });
});
