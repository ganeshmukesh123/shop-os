import { Table } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { FamilyRow } from "./components/FamilyRow";
import { ItemRow } from "./components/ItemRow";
import { ITEM_LIST_TEST_IDS as TEST_IDS } from "./constants";
import type { IItemListProps } from "./types";

const COLUMNS = uiText.itemList.columns;

/**
 * The Items table: Item, Price (₹), Stock and the row's actions (spec 021 FR-005, FR-006). By
 * family, a family is one row whose grid opens under it (US3).
 */
export function ItemList(props: IItemListProps) {
  const { rows, renderActions, openFamilyId, onToggleFamily, onEditFamily, renderGrid } = props;
  return (
    <Table.Root
      ref={props.listRef}
      data-testid={TEST_IDS.table}
      className="shopos-item-list"
      variant="surface"
      size="1"
    >
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>{COLUMNS.item}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">{COLUMNS.price}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">{COLUMNS.stock}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell />
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {rows.map((row) =>
          row.kind === "family" ? (
            <FamilyRow
              key={row.familyId}
              row={row}
              isOpen={row.familyId === openFamilyId}
              onToggle={() => onToggleFamily(row.familyId)}
              onEditFamily={() => onEditFamily(row.familyId)}
            >
              {row.familyId === openFamilyId ? renderGrid(row) : null}
            </FamilyRow>
          ) : (
            <ItemRow key={row.id} row={row} actions={renderActions(row)} />
          ),
        )}
      </Table.Body>
    </Table.Root>
  );
}
