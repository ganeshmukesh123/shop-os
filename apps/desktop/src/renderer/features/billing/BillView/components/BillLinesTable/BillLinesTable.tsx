import { Table } from "@radix-ui/themes";
import { formatQuantity, formatRupees } from "@shopos/core";
import { uiText } from "../../../../../shared/text/strings";
import { TintedNote } from "./components/TintedNote";
import type { IBillLinesTableProps } from "./types";
import { BILL_VIEW_LINES_TABLE_TEST_IDS as TEST_IDS } from "./constants";

/** One row per saved line: item (a tinted can with its mix), quantity, rate, discount, amount. */
export function BillLinesTable({ lines }: IBillLinesTableProps) {
  return (
    <Table.Root variant="surface">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>{uiText.bill.item}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">{uiText.bill.qty}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">{uiText.bill.rate}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">{uiText.bill.discount}</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell justify="end">{uiText.bill.amount}</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {lines.map((billLine) => (
          <Table.Row data-testid={TEST_IDS.lineRow} key={billLine.id}>
            <Table.RowHeaderCell data-testid={TEST_IDS.nameCell}>
              {billLine.itemNameSnapshot}
              {billLine.tintShade && <TintedNote shade={billLine.tintShade} />}
              {!billLine.tintShade && billLine.tint && (
                <TintedNote colorants={billLine.tint.colorants} />
              )}
            </Table.RowHeaderCell>
            <Table.Cell data-testid={TEST_IDS.quantityCell} justify="end">
              {formatQuantity(billLine.quantityMilli)} {billLine.unitSnapshot}
            </Table.Cell>
            <Table.Cell data-testid={TEST_IDS.rateCell} justify="end">
              {formatRupees(billLine.ratePaise)}
            </Table.Cell>
            <Table.Cell data-testid={TEST_IDS.discountCell} justify="end">
              {billLine.lineDiscountPaise ? formatRupees(billLine.lineDiscountPaise) : ""}
            </Table.Cell>
            <Table.Cell data-testid={TEST_IDS.amountCell} justify="end">
              {formatRupees(billLine.amountPaise)}
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  );
}
