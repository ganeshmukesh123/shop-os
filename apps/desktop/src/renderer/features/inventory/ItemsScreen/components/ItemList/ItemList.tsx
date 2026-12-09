import { Table } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { ItemRow } from "./components/ItemRow";
import { ITEM_LIST_TEST_IDS as TEST_IDS } from "./constants";
import type { IItemListProps } from "./types";

const COLUMNS = uiText.itemList.columns;

/** The Items table: Item, Price (₹), Stock and the row's actions (spec 021 FR-005, FR-006). */
export function ItemList({ rows, renderActions }: IItemListProps) {
  return (
    <Table.Root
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
        {rows.map((row) => (
          <ItemRow key={row.id} row={row} actions={renderActions(row)} />
        ))}
      </Table.Body>
    </Table.Root>
  );
}
