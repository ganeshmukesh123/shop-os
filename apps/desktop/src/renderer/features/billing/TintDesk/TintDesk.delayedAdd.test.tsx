import { act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IAddedTintShade, IFamilyDetail, IVariant } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { CHOICE_LIST_TEST_IDS } from "../TintPicker/components/ChoiceList/constants";
import { TintDesk } from "./TintDesk";
import { TINT_DESK_TEST_IDS as TEST_IDS } from "./constants";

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

describe("TintDesk: delayed inline shade creation", () => {
  it("keeps amount typed while inline shade creation is pending and enables Add to bill once saved", async () => {
    let resolveAdd!: (result: { shade: IAddedTintShade }) => void;
    const pendingAdd = new Promise<{ shade: IAddedTintShade }>((resolve) => {
      resolveAdd = resolve;
    });
    installFakeShopos({
      "families.get": () =>
        ({ family: { brandId: "brand-ap" }, variants: [APEX_4L] }) as unknown as IFamilyDetail,
      "catalogue.brands.list": () => ({ brands: [{ id: "brand-ap", name: "Asian Paints" }] }),
      "tint.shades.search": () => ({ shades: [] }),
      "tint.machine.lastPrice": () => null,
      "tint.shades.add": () => pendingAdd,
    });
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

    await screen.findByTestId(CHOICE_LIST_TEST_IDS.choiceOption);
    await userEvent.click(screen.getByTestId(TEST_IDS.openAddShadeButton));
    await userEvent.type(screen.getByTestId(TEST_IDS.addShadeCodeInput), "7241");
    await userEvent.type(screen.getByTestId(TEST_IDS.addShadeNameInput), "Magnolia Mist");
    await userEvent.click(screen.getByTestId(TEST_IDS.saveShadeButton));

    // Staff types the machine amount before the async tint.shades.add response arrives
    const amountInput = screen.getByTestId(TEST_IDS.amountInput) as HTMLInputElement;
    await userEvent.type(amountInput, "1450");
    expect(amountInput.value).toBe("1450");
    expect((screen.getByTestId(TEST_IDS.addToBillButton) as HTMLButtonElement).disabled).toBe(true);

    await act(async () => {
      resolveAdd({
        shade: {
          id: "shade-7241",
          brandId: "brand-ap",
          brandName: "Asian Paints",
          code: "7241",
          name: "Magnolia Mist",
        },
      });
      await Promise.resolve();
    });

    await waitFor(() =>
      expect((screen.getByTestId(TEST_IDS.addToBillButton) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    );
    expect(amountInput.value).toBe("1450");
    await userEvent.click(screen.getByTestId(TEST_IDS.addToBillButton));
    expect(onAddTinted).toHaveBeenCalledWith(
      expect.objectContaining({ id: "apex-4l" }),
      expect.objectContaining({ machineTint: { shadeId: "shade-7241" }, ratePaise: 145_000 }),
    );
  });
});
