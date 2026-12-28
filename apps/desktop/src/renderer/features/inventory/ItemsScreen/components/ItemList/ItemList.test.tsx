import userEvent from "@testing-library/user-event";
import type { IItemListFamilyRow, IItemListItemRow } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { FAMILY_ROW_TEST_IDS as FAMILY } from "./components/FamilyRow/constants";
import { ITEM_ROW_TEST_IDS } from "./components/ItemRow/constants";
import { ItemList } from "./ItemList";

const row = (id: string, name: string): IItemListItemRow => ({
  kind: "item",
  id,
  name,
  itemCode: `ITM-${id}`,
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 3_500,
  stockMilli: 5_000,
  isActive: true,
  needsCorrection: false,
  familyId: `family-${id}`,
});
const APEX: IItemListFamilyRow = {
  kind: "family",
  familyId: "family-apex",
  name: "Apex Exterior Emulsion",
  axes: [{ key: "pack_size", valueCount: 2 }],
  itemCount: 2,
  minPricePaise: 32_000,
  maxPricePaise: 142_000,
  stockMilli: 12_000,
  unit: "pcs",
  needsCorrectionCount: 0,
  matchedVariantId: null,
};
const NO_FAM = {
  openFamilyId: null,
  onToggleFamily: () => undefined,
  onEditFamily: () => undefined,
  renderGrid: () => null,
};

describe("ItemList (spec 021 US2)", () => {
  it("has the columns Item, Price (₹) and Stock, without Unit or Status", () => {
    renderWithTheme(<ItemList rows={[]} renderActions={() => null} {...NO_FAM} />);

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Item",
      "Price (₹)",
      "Stock",
      "",
    ]);
  });

  it("draws one two-line row per item, with the actions the screen gives", () => {
    renderWithTheme(
      <ItemList
        rows={[row("1", "Anchor switch 6A"), row("2", "Teflon Tape")]}
        renderActions={(listedRow) => <span>{`actions for ${listedRow.name}`}</span>}
        {...NO_FAM}
      />,
    );

    expect(
      screen.getAllByTestId(ITEM_ROW_TEST_IDS.nameText).map((nameText) => nameText.textContent),
    ).toEqual(["Anchor switch 6A", "Teflon Tape"]);
    expect(screen.getByText("actions for Teflon Tape")).toBeTruthy();
  });

  it("draws a family as one row, and renders its grid only while open (US3)", async () => {
    const onToggle = vi.fn();
    const onEditFamily = vi.fn();
    const grid = vi.fn((fam: IItemListFamilyRow) => <span>{`grid of ${fam.name}`}</span>);
    const closed = (
      <ItemList rows={[APEX]} renderActions={() => null} {...NO_FAM} renderGrid={grid} />
    );
    renderWithTheme(closed).unmount();
    expect(grid).not.toHaveBeenCalled();
    const open = (
      <ItemList
        rows={[row("1", "Anchor switch 6A"), APEX]}
        renderActions={() => null}
        openFamilyId="family-apex"
        onToggleFamily={onToggle}
        onEditFamily={onEditFamily}
        renderGrid={grid}
      />
    );
    renderWithTheme(open);
    await userEvent.click(screen.getByTestId(FAMILY.toggleButton));
    await userEvent.click(screen.getByTestId(FAMILY.editFamilyButton));
    expect(screen.getByTestId(FAMILY.nameText).textContent).toBe("Apex Exterior Emulsion");
    expect(screen.getByText("grid of Apex Exterior Emulsion")).toBeTruthy();
    expect(onToggle).toHaveBeenCalledWith("family-apex");
    expect(onEditFamily).toHaveBeenCalledWith("family-apex");
  });
});
