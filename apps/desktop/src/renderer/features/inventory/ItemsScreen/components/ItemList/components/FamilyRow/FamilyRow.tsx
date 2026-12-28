import { Button, Table, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../shared/text/strings";
import { FamilyRowName } from "./components/FamilyRowName";
import { FAMILY_ROW_TEST_IDS as TEST_IDS, GRID_COLUMN_SPAN } from "./constants";
import { familyPriceText, familyStockText } from "./familyRowWords";
import type { IFamilyRowProps } from "./types";
import { useEscapeToToggle } from "./useEscapeToToggle";

function FamilyRowSummaryCells({
  row,
  onEditFamily,
}: Pick<IFamilyRowProps, "row" | "onEditFamily">) {
  return (
    <>
      <Table.Cell justify="end">
        <Text data-testid={TEST_IDS.priceText} size="2" color="gray">
          {familyPriceText(row)}
        </Text>
      </Table.Cell>
      <Table.Cell justify="end">
        <Text data-testid={TEST_IDS.stockText} size="3" weight="bold">
          {familyStockText(row)}
        </Text>
      </Table.Cell>
      <Table.Cell justify="end">
        <Button
          data-testid={TEST_IDS.editFamilyButton}
          size="2"
          variant="soft"
          onClick={onEditFamily}
        >
          {uiText.familyRow.editFamily}
        </Button>
      </Table.Cell>
    </>
  );
}

/**
 * A family of 2 or more items as one row (spec 021 US3): ▸ opens its grid underneath, Esc in the
 * grid comes back to ▸ (FR-012). Edit family opens the family's form (US4).
 */
export function FamilyRow({ row, isOpen, onToggle, onEditFamily, children }: IFamilyRowProps) {
  const { toggleRef, returnOnEscape } = useEscapeToToggle();
  const gridId = `family-row-grid-${row.familyId}`;
  const nameProps = { row, isOpen, gridId, onToggle, toggleRef };
  return (
    <>
      <Table.Row data-testid={TEST_IDS.row} className="shopos-family-row">
        <Table.RowHeaderCell>
          <FamilyRowName {...nameProps} />
        </Table.RowHeaderCell>
        <FamilyRowSummaryCells row={row} onEditFamily={onEditFamily} />
      </Table.Row>
      {isOpen && (
        <Table.Row>
          <Table.Cell
            id={gridId}
            data-testid={TEST_IDS.gridCell}
            colSpan={GRID_COLUMN_SPAN}
            onKeyDown={returnOnEscape}
          >
            {children}
          </Table.Cell>
        </Table.Row>
      )}
    </>
  );
}
