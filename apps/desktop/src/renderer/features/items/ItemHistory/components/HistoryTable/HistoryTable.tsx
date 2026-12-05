import { Table, Text } from "@radix-ui/themes";
import { businessDateOf, formatQuantity } from "@shopos/core";
import { SHOP_TIME_ZONE } from "../../../../../shared/constants/shopTimeZone";
import { uiText } from "../../../../../shared/text/strings";
import type { IHistoryTableProps } from "./types";

/** One row per change: when, what, how much, and the bill or note (spec 002 T096). */
export function HistoryTable({ events, variantId }: IHistoryTableProps) {
  const text = uiText.history;
  return (
    <Table.Root size="1">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>{text.date}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.what}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">{text.quantity}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>{text.detail}</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {events.map((event, eventIndex) => (
          <Table.Row key={`${event.at}-${eventIndex}`}>
            <Table.Cell>{businessDateOf(event.at, SHOP_TIME_ZONE)}</Table.Cell>
            <Table.RowHeaderCell>
              {text.kinds[event.kind]}
              {event.variantId !== variantId && (
                <Text as="div" size="1" color="gray">
                  {text.fromMerged}
                </Text>
              )}
            </Table.RowHeaderCell>
            <Table.Cell justify="end">{formatQuantity(event.qtyMilli)}</Table.Cell>
            <Table.Cell>{event.billNo ?? event.note ?? ""}</Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  );
}
