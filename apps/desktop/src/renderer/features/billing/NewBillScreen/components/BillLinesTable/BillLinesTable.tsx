import { Table, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { BillLineRow } from "../../../BillLineRow";
import type { IBillLinesTableProps } from "./types";
import { BILL_LINES_TABLE_TEST_IDS as TEST_IDS } from "./constants";

/** The lines of the bill so far, or a hint to search for the first item. */
export function BillLinesTable({
  lines,
  results,
  onLineChange,
  onLineRemove,
  onEnterQty,
  onQtyFieldRef,
  onSelectLine,
}: IBillLinesTableProps) {
  if (lines.length === 0)
    return (
      <Text data-testid={TEST_IDS.emptyText} color="gray">
        {uiText.bill.empty}
      </Text>
    );
  return (
    <Table.Root variant="surface">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell data-testid={TEST_IDS.itemColumnHeader}>
            {uiText.bill.item}
          </Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell data-testid={TEST_IDS.qtyColumnHeader}>
            {uiText.bill.qty}
          </Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell data-testid={TEST_IDS.rateColumnHeader}>
            {uiText.bill.rate}
          </Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell data-testid={TEST_IDS.discountColumnHeader}>
            {uiText.bill.discount}
          </Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell data-testid={TEST_IDS.amountColumnHeader} justify="end">
            {uiText.bill.amount}
          </Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell />
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {lines.map((draftLine, listIndex) => (
          <BillLineRow
            key={draftLine.key}
            line={draftLine}
            result={results[listIndex]!}
            ref={(quantityField) => onQtyFieldRef(draftLine.key, quantityField)}
            onChange={(linePatch) => onLineChange(draftLine.key, linePatch)}
            onRemove={() => onLineRemove(draftLine.key)}
            onEnterQty={onEnterQty}
            onSelectLine={() => onSelectLine?.(draftLine.key)}
          />
        ))}
      </Table.Body>
    </Table.Root>
  );
}
