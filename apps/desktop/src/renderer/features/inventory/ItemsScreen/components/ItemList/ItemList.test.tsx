import type { IItemListItemRow } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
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

describe("ItemList (spec 021 US2)", () => {
  it("has the columns Item, Price (₹) and Stock, without Unit or Status", () => {
    renderWithTheme(<ItemList rows={[]} renderActions={() => null} />);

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
      />,
    );

    expect(
      screen.getAllByTestId(ITEM_ROW_TEST_IDS.nameText).map((nameText) => nameText.textContent),
    ).toEqual(["Anchor switch 6A", "Teflon Tape"]);
    expect(screen.getByText("actions for Teflon Tape")).toBeTruthy();
  });
});
