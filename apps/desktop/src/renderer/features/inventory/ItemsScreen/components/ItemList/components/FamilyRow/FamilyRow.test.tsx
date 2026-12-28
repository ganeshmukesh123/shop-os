import type { ReactNode } from "react";
import { Button, DropdownMenu, Table } from "@radix-ui/themes";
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

function renderRow(
  row: IItemListFamilyRow,
  isOpen = false,
  children: ReactNode = <span>the grid</span>,
) {
  const onToggle = vi.fn();
  const onEditFamily = vi.fn();
  renderWithTheme(
    <Table.Root>
      <Table.Body>
        <FamilyRow row={row} isOpen={isOpen} onToggle={onToggle} onEditFamily={onEditFamily}>
          {children}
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
    expect(screen.queryByTestId(FAMILY_ROW_TEST_IDS.warningText)).toBeNull();
    expect(textOf(FAMILY_ROW_TEST_IDS.priceText)).toBe("320.00 – 1,420.00");
    expect(textOf(FAMILY_ROW_TEST_IDS.stockText)).toBe("30 pcs");
  });

  it("shows one or several items needing correction in orange, and mixed units", () => {
    const { unmount } = renderWithTheme(
      <Table.Root>
        <Table.Body>
          <FamilyRow
            row={{ ...APEX, needsCorrectionCount: 1, stockMilli: null, unit: null }}
            isOpen={false}
            onToggle={vi.fn()}
            onEditFamily={vi.fn()}
          >
            <span>the grid</span>
          </FamilyRow>
        </Table.Body>
      </Table.Root>,
    );

    expect(textOf(FAMILY_ROW_TEST_IDS.detailText)).toBe(
      "Family · 3 base paints × 2 pack sizes · 6 items · 1 needs correction",
    );
    expect(
      screen.getByTestId(FAMILY_ROW_TEST_IDS.warningText).getAttribute("data-accent-color"),
    ).toBe("orange");
    expect(textOf(FAMILY_ROW_TEST_IDS.stockText)).toBe("mixed units");
    unmount();

    renderRow({ ...APEX, needsCorrectionCount: 2 });

    expect(textOf(FAMILY_ROW_TEST_IDS.detailText)).toBe(
      "Family · 3 base paints × 2 pack sizes · 6 items · 2 need correction",
    );
    expect(textOf(FAMILY_ROW_TEST_IDS.warningText)).toBe("2 need correction");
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
    expect(screen.queryByTestId(FAMILY_ROW_TEST_IDS.gridCell)).toBeNull();
  });

  it("shows the grid under the row when open, links aria-controls, and says Close", () => {
    renderRow(APEX, true);

    const toggleButton = screen.getByTestId(FAMILY_ROW_TEST_IDS.toggleButton);
    const gridCell = screen.getByTestId(FAMILY_ROW_TEST_IDS.gridCell);

    expect(gridCell.textContent).toBe("the grid");
    expect(toggleButton.getAttribute("aria-expanded")).toBe("true");
    expect(toggleButton.getAttribute("aria-controls")).toBe(gridCell.id);
    expect(screen.getByRole("button", { name: "Close Apex Exterior Emulsion" })).toBeTruthy();
  });

  it("returns the focus to its button on Esc inside the grid (FR-012)", async () => {
    renderRow(APEX, true);
    screen.getByText("the grid").setAttribute("tabindex", "0");
    screen.getByText("the grid").focus();

    await userEvent.keyboard("{Escape}");

    expect(document.activeElement).toBe(screen.getByTestId(FAMILY_ROW_TEST_IDS.toggleButton));
  });

  it("leaves Esc to an open Radix menu inside the grid instead of jumping to ▸", async () => {
    renderRow(
      APEX,
      true,
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <Button>More actions for APX2 4 L</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item>Edit</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );

    const menuTrigger = screen.getByRole("button", { name: "More actions for APX2 4 L" });
    await userEvent.click(menuTrigger);
    expect(await screen.findByRole("menuitem", { name: "Edit" })).toBeTruthy();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();
    expect(document.activeElement).not.toBe(screen.getByTestId(FAMILY_ROW_TEST_IDS.toggleButton));
  });

  it("opens Edit family for its family (spec 021 T052)", async () => {
    const { onEditFamily } = renderRow(APEX);

    await userEvent.click(screen.getByTestId(FAMILY_ROW_TEST_IDS.editFamilyButton));

    expect(onEditFamily).toHaveBeenCalled();
  });
});
