import { Table, Text } from "@radix-ui/themes";
import { businessDateOf, formatQuantity } from "@shopos/core";
import { SHOP_TIME_ZONE } from "../../../../../shared/constants/shopTimeZone";
import { uiText } from "../../../../../shared/text/strings";
import type { IHistoryTableProps } from "./types";
import { HISTORY_TABLE_TEST_IDS as TEST_IDS } from "./constants";

/** One row per change: when, what, how much, and the bill or note (spec 002 T096). */
export function HistoryTable({ events, variantId }: IHistoryTableProps) {
  const text = uiText.history;
  return (
    <Table.Root size="1">
      <Table.Header>
        <Table.Row data-testid={TEST_IDS.headerRow}>
          <Table.ColumnHeaderCell>{text.date}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.what}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">{text.quantity}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.detail}</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {events.map((event, eventIndex) => (
          <Table.Row data-testid={TEST_IDS.eventRow} key={`${event.at}-${eventIndex}`}>
            <Table.Cell>{businessDateOf(event.at, SHOP_TIME_ZONE)}</Table.Cell>
            <Table.RowHeaderCell data-testid={TEST_IDS.kindRowHeader}>
              {text.kinds[event.kind]}
              {event.variantId !== variantId && (
                <Text data-testid={TEST_IDS.mergedNoteText} as="div" size="1" color="gray">
                  {text.fromMerged}
                </Text>
              )}
            </Table.RowHeaderCell>
            <Table.Cell data-testid={TEST_IDS.quantityCell} justify="end">
              {formatQuantity(event.qtyMilli)}
            </Table.Cell>
            <Table.Cell data-testid={TEST_IDS.referenceCell}>
              {event.billNo ?? event.note ?? ""}
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  );
}
