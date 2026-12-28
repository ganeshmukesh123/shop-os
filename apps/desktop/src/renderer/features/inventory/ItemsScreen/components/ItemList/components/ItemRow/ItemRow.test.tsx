import { Table } from "@radix-ui/themes";
import type { IItemListItemRow } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../../../tests/helpers/testIdQueries";
import { ITEM_ROW_TEST_IDS } from "./constants";
import { ItemRow } from "./ItemRow";

const ANCHOR_SWITCH: IItemListItemRow = {
  kind: "item",
  id: "item-anchor",
  name: "Anchor switch 6A",
  itemCode: "ANC-6A",
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 3_500,
  stockMilli: 205_000,
  isActive: true,
  needsCorrection: false,
  familyId: "family-anchor",
};

function renderRow(row: IItemListItemRow) {
  renderWithTheme(
    <Table.Root>
      <Table.Body>
        <ItemRow row={row} actions={<button type="button">Adjust stock</button>} />
      </Table.Body>
    </Table.Root>,
  );
}

const textOf = (testId: string) => screen.getByTestId(testId).textContent;

describe("ItemRow (spec 021 US2, FR-005)", () => {
  it("shows the name, then the code and unit, with price and stock in their columns", () => {
    renderRow(ANCHOR_SWITCH);

    expect(textOf(ITEM_ROW_TEST_IDS.nameText)).toBe("Anchor switch 6A");
    expect(textOf(ITEM_ROW_TEST_IDS.detailText)).toBe("ANC-6A · pcs");
    expect(textOf(ITEM_ROW_TEST_IDS.priceText)).toBe("35.00");
    expect(textOf(ITEM_ROW_TEST_IDS.stockText)).toBe("205 pcs");
    expect(screen.getByText("Adjust stock")).toBeTruthy();
  });

  it("says in words that stock is below zero, and marks the stock too", () => {
    renderRow({
      ...ANCHOR_SWITCH,
      name: "Wall putty 20 kg",
      itemCode: "WP-20",
      unit: "bag",
      stockMilli: -2_000,
      needsCorrection: true,
    });

    expect(textOf(ITEM_ROW_TEST_IDS.detailText)).toBe(
      "WP-20 · bag · Needs correction: stock below zero",
    );
    expect(textOf(ITEM_ROW_TEST_IDS.stockText)).toBe("-2 bag");
    expect(screen.getByTestId(ITEM_ROW_TEST_IDS.stockText).getAttribute("data-accent-color")).toBe(
      "orange",
    );
  });

  it("says Inactive in words, and dims the row", () => {
    renderRow({ ...ANCHOR_SWITCH, isActive: false });

    expect(textOf(ITEM_ROW_TEST_IDS.detailText)).toBe("ANC-6A · pcs · Inactive");
    expect(screen.getByTestId(ITEM_ROW_TEST_IDS.row).className).toContain("shopos-row-inactive");
  });

  it("names the row by the item, for screen readers", () => {
    renderRow(ANCHOR_SWITCH);

    expect(screen.getByRole("rowheader").textContent).toContain("Anchor switch 6A");
  });
});
