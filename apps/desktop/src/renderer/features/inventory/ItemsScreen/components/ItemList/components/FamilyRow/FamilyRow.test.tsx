import { Table } from "@radix-ui/themes";
import userEvent from "@testing-library/user-event";
import type { IItemListFamilyRow } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../../../tests/helpers/testIdQueries";
import { FAMILY_ROW_TEST_IDS } from "./constants";
import { FamilyRow } from "./FamilyRow";

/** Spec 021 T031 (US3 scenario 1, contracts/items-screen.md FamilyRow). */
const APEX: IItemListFamilyRow = {
  kind: "family",
  familyId: "family-apex",
  name: "Apex Exterior Emulsion",
  axes: [
    { key: "base_type", valueCount: 3 },
    { key: "pack_size", valueCount: 2 },
  ],
  itemCount: 6,
  minPricePaise: 32_000,
  maxPricePaise: 142_000,
  stockMilli: 30_000,
  unit: "pcs",
  needsCorrectionCount: 0,
  matchedVariantId: null,
};

function renderRow(row: IItemListFamilyRow, isOpen = false) {
  const onToggle = vi.fn();
  const onEditFamily = vi.fn();
  renderWithTheme(
    <Table.Root>
      <Table.Body>
        <FamilyRow row={row} isOpen={isOpen} onToggle={onToggle} onEditFamily={onEditFamily}>
          <span>the grid</span>
        </FamilyRow>
      </Table.Body>
    </Table.Root>,
  );
  return { onToggle, onEditFamily };
}

const textOf = (testId: string) => screen.getByTestId(testId).textContent;

describe("FamilyRow (spec 021 US3)", () => {
  it("shows the family's name, attributes, item count, price range and stock", () => {
    renderRow(APEX);

    expect(textOf(FAMILY_ROW_TEST_IDS.nameText)).toBe("Apex Exterior Emulsion");
    expect(textOf(FAMILY_ROW_TEST_IDS.detailText)).toBe(
      "Family · 3 base paints × 2 pack sizes · 6 items",
    );
    expect(textOf(FAMILY_ROW_TEST_IDS.priceText)).toBe("320.00 – 1,420.00");
    expect(textOf(FAMILY_ROW_TEST_IDS.stockText)).toBe("30 pcs");
  });

  it("says how many items need correction, and that units are mixed", () => {
    renderRow({ ...APEX, needsCorrectionCount: 1, stockMilli: null, unit: null });

    expect(textOf(FAMILY_ROW_TEST_IDS.detailText)).toBe(
      "Family · 3 base paints × 2 pack sizes · 6 items · 1 needs correction",
    );
    expect(textOf(FAMILY_ROW_TEST_IDS.stockText)).toBe("mixed units");
  });

  it("shows one price when every item costs the same", () => {
    renderRow({ ...APEX, maxPricePaise: 32_000 });

    expect(textOf(FAMILY_ROW_TEST_IDS.priceText)).toBe("320.00");
  });

  it("opens with its named button, and shows its grid only when open", async () => {
    const { onToggle } = renderRow(APEX);

    await userEvent.click(
      screen.getByTestIdWithRole(FAMILY_ROW_TEST_IDS.toggleButton, {
        role: "button",
        name: "Open Apex Exterior Emulsion",
      }),
    );

    expect(onToggle).toHaveBeenCalled();
    expect(screen.queryByText("the grid")).toBeNull();
  });

  it("shows the grid under the row when open, and its button says Close", () => {
    renderRow(APEX, true);

    expect(screen.getByText("the grid")).toBeTruthy();
    expect(screen.getByTestId(FAMILY_ROW_TEST_IDS.toggleButton).getAttribute("aria-expanded")).toBe(
      "true",
    );
    expect(screen.getByRole("button", { name: "Close Apex Exterior Emulsion" })).toBeTruthy();
  });

  it("returns the focus to its button on Esc inside the grid (FR-012)", async () => {
    renderRow(APEX, true);
    screen.getByText("the grid").setAttribute("tabindex", "0");
    screen.getByText("the grid").focus();

    await userEvent.keyboard("{Escape}");

    expect(document.activeElement).toBe(screen.getByTestId(FAMILY_ROW_TEST_IDS.toggleButton));
  });

  it("opens Edit family for its family (spec 021 T052)", async () => {
    const { onEditFamily } = renderRow(APEX);

    await userEvent.click(screen.getByTestId(FAMILY_ROW_TEST_IDS.editFamilyButton));

    expect(onEditFamily).toHaveBeenCalled();
  });
});
