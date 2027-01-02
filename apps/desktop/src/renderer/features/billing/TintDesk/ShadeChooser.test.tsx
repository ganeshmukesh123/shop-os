import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IFamilyDetail, ITintShade, IVariant } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { TintDesk } from "./TintDesk";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";

const TWO_BRANDS = [
  { id: "brand-ap", name: "Asian Paints" },
  { id: "brand-bo", name: "Birla Opus" },
];

const OPUS_4L = {
  id: "opus-4l",
  familyId: "opus",
  displayName: "Birla Opus One Base 1 4 L",
  axes: { base_type: "Base 1", pack_size: "4 L" },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 130_000,
  stockMilli: 10_000,
  isActive: true,
  mergedIntoId: null,
} as unknown as IVariant;

const SHADE_OPUS: ITintShade = {
  id: "shade-bo-550",
  shadeCode: "BO-550",
  shadeName: "Coral Breeze",
  brandId: "brand-bo",
  brandName: "Birla Opus",
  shadeCard: null,
  source: "library",
  customerLabel: null,
  siteLabel: null,
  lastAmountPaise: 150_000,
  hasFormula: false,
};

const SHADE_AP: ITintShade = {
  id: "shade-ap-7241",
  shadeCode: "7241",
  shadeName: "7241",
  brandId: "brand-ap",
  brandName: "Asian Paints",
  shadeCard: null,
  source: "library",
  customerLabel: null,
  siteLabel: null,
  lastAmountPaise: null,
  hasFormula: false,
};

const SHADE_CUSTOM: ITintShade = {
  id: "shade-custom",
  shadeCode: "C-99",
  shadeName: "C-99",
  brandId: null,
  brandName: null,
  shadeCard: null,
  source: "custom",
  customerLabel: null,
  siteLabel: null,
  lastAmountPaise: null,
  hasFormula: false,
};

const ALL_SHADES = [SHADE_AP, SHADE_OPUS, SHADE_CUSTOM];

function setupSecondBrandDesk(overrides: Parameters<typeof installFakeShopos>[0] = {}) {
  return installFakeShopos({
    "families.get": () =>
      ({
        family: { id: "opus", name: "Birla Opus One", brandId: "brand-bo" },
        variants: [OPUS_4L],
      }) as unknown as IFamilyDetail,
    "catalogue.brands.list": () => ({ brands: TWO_BRANDS }),
    "tint.shades.search": ({ brandId }) => ({
      shades: brandId ? ALL_SHADES.filter((shade) => shade.brandId === brandId) : ALL_SHADES,
    }),
    "tint.machine.lastPrice": ({ shadeId }) =>
      shadeId === SHADE_OPUS.id ? { amountPaise: 150_000, billDate: "2026-12-20" } : null,
    ...overrides,
  });
}

async function pickBrandFilter(brandLabel: string) {
  await userEvent.click(screen.getByTestId(TEST_IDS.brandFilter));
  await userEvent.click(
    await screen.findByTestIdWithRole(TEST_IDS.brandFilterOption, {
      role: "option",
      name: brandLabel,
    }),
  );
}

describe("TintDesk ShadeChooser brand defaults and selection hygiene (FR-011)", () => {
  it("defaults brand filter and inline shade creation to the can's brand even when second in the list", async () => {
    const fake = setupSecondBrandDesk({
      "tint.shades.add": (input) => ({
        shade: {
          id: "shade-bo-new",
          brandId: input.brandId,
          brandName: "Birla Opus",
          code: input.code,
          name: input.code,
        },
      }),
    });

    renderWithTheme(
      <TintDesk
        familyId="opus"
        title="Birla Opus One"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={vi.fn()}
      />,
    );

    expect(
      await screen.findByTestIdWithText(
        TEST_IDS.shadeOption,
        "Birla Opus · BO-550 — Coral Breeze (₹1,500.00)",
      ),
    ).toBeTruthy();
    expect(screen.getByTestId(TEST_IDS.brandFilter).textContent).toContain("Birla Opus");
    const searchCalls = fake.calls.filter((call) => call.commandName === "tint.shades.search");
    expect(
      searchCalls.every((call) => (call.input as { brandId?: string }).brandId === "brand-bo"),
    ).toBe(true);

    await userEvent.click(screen.getByTestId(TEST_IDS.openAddShadeButton));
    await userEvent.type(screen.getByTestId(TEST_IDS.addShadeCodeInput), "BO-101");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveShadeButton));

    const addCall = fake.calls.find((call) => call.commandName === "tint.shades.add");
    expect(addCall?.input).toEqual({ brandId: "brand-bo", code: "BO-101", name: undefined });
  });

  it("clears an incompatible shade selection and amount when switching to another brand", async () => {
    setupSecondBrandDesk();
    const onAddTinted = vi.fn();

    renderWithTheme(
      <TintDesk
        familyId="opus"
        title="Birla Opus One"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={onAddTinted}
      />,
    );

    await userEvent.click(
      await screen.findByTestIdWithText(
        TEST_IDS.shadeOption,
        "Birla Opus · BO-550 — Coral Breeze (₹1,500.00)",
      ),
    );
    await screen.findByTestId(TEST_IDS.lastPriceHint);
    expect((screen.getByTestId(TEST_IDS.addToBillButton) as HTMLButtonElement).disabled).toBe(
      false,
    );

    // Switch filter from Birla Opus -> Asian Paints: old Birla Opus selection must clear
    await pickBrandFilter("Asian Paints");

    await waitFor(() =>
      expect(screen.getByTestIdWithText(TEST_IDS.shadeOption, "Asian Paints · 7241")).toBeTruthy(),
    );
    expect((screen.getByTestId(TEST_IDS.amountInput) as HTMLInputElement).value).toBe("");
    expect(screen.queryByTestId(TEST_IDS.lastPriceHint)).toBeNull();
    expect((screen.getByTestId(TEST_IDS.addToBillButton) as HTMLButtonElement).disabled).toBe(true);
    expect(onAddTinted).not.toHaveBeenCalled();
  });

  it("keeps a compatible selection when switching to All brands and still defaults new shades to the can's brand", async () => {
    const fake = setupSecondBrandDesk({
      "tint.shades.add": (input) => ({
        shade: {
          id: "shade-bo-202",
          brandId: input.brandId,
          brandName: "Birla Opus",
          code: input.code,
          name: input.code,
        },
      }),
    });
    const onClose = vi.fn();

    renderWithTheme(
      <TintDesk
        familyId="opus"
        title="Birla Opus One"
        onClose={onClose}
        onAddPlain={vi.fn()}
        onAddTinted={vi.fn()}
      />,
    );

    await userEvent.click(
      await screen.findByTestIdWithText(
        TEST_IDS.shadeOption,
        "Birla Opus · BO-550 — Coral Breeze (₹1,500.00)",
      ),
    );
    await screen.findByTestId(TEST_IDS.lastPriceHint);

    // Switching to All brands keeps Birla Opus shade compatible & selectable
    await pickBrandFilter("All brands");
    expect((screen.getByTestId(TEST_IDS.addToBillButton) as HTMLButtonElement).disabled).toBe(
      false,
    );
    expect(await screen.findByTestIdWithText(TEST_IDS.shadeOption, "C-99")).toBeTruthy();

    // Opening Add shade from All brands still defaults to Birla Opus (the can's brand)
    await userEvent.click(screen.getByTestId(TEST_IDS.openAddShadeButton));
    await userEvent.type(screen.getByTestId(TEST_IDS.addShadeCodeInput), "BO-202");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveShadeButton));

    const addCall = fake.calls.find((call) => call.commandName === "tint.shades.add");
    expect(addCall?.input).toEqual({ brandId: "brand-bo", code: "BO-202", name: undefined });

    // Selecting a custom shade without brandName uses fallback label and Escape closes dialog
    await userEvent.click(screen.getByTestIdWithText(TEST_IDS.shadeOption, "C-99"));
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("updates the brand filter when a new shade is saved under a different brand inline", async () => {
    setupSecondBrandDesk({
      "tint.shades.add": (input) => ({
        shade: {
          id: "shade-ap-new",
          brandId: input.brandId,
          brandName: "Asian Paints",
          code: input.code,
          name: input.code,
        },
      }),
    });

    renderWithTheme(
      <TintDesk
        familyId="opus"
        title="Birla Opus One"
        onClose={vi.fn()}
        onAddPlain={vi.fn()}
        onAddTinted={vi.fn()}
      />,
    );

    await screen.findByTestIdWithText(
      TEST_IDS.shadeOption,
      "Birla Opus · BO-550 — Coral Breeze (₹1,500.00)",
    );
    await userEvent.click(screen.getByTestId(TEST_IDS.openAddShadeButton));
    await userEvent.click(screen.getByTestId(TEST_IDS.addShadeBrandSelect));
    await userEvent.click(
      await screen.findByTestIdWithRole(TEST_IDS.addShadeBrandOption, {
        role: "option",
        name: "Asian Paints",
      }),
    );
    await userEvent.type(screen.getByTestId(TEST_IDS.addShadeCodeInput), "AP-909");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveShadeButton));

    await waitFor(() =>
      expect(screen.getByTestId(TEST_IDS.brandFilter).textContent).toContain("Asian Paints"),
    );
  });
});
