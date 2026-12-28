import { Button, Table, Text } from "@radix-ui/themes";
import { formatRupees } from "@shopos/core";
import { StatusBadge } from "../../../../../shared/components/StatusBadge/StatusBadge";
import { uiText } from "../../../../../shared/text/strings";
import type { IBillRowProps } from "./types";
import { BILL_ROW_TEST_IDS as TEST_IDS } from "./constants";

/** One saved bill; the number opens it, and a cancelled bill says "Cancelled" in words. */
export function BillRow({ bill, onOpen }: IBillRowProps) {
  return (
    <Table.Row>
      <Table.RowHeaderCell data-testid={TEST_IDS.billNumberRowHeader}>
        <Button
          data-testid={TEST_IDS.openButton}
          size="2"
          variant="ghost"
          onClick={() => onOpen(bill.id)}
        >
          {bill.number}
        </Button>
      </Table.RowHeaderCell>
      <Table.Cell data-testid={TEST_IDS.dateCell}>
        {bill.billDate.replace("T", " ").slice(0, 16)}
      </Table.Cell>
      <Table.Cell data-testid={TEST_IDS.customerCell}>{bill.customerName ?? ""}</Table.Cell>
      <Table.Cell data-testid={TEST_IDS.paymentCell}>{uiText.payment[bill.paymentMode]}</Table.Cell>
      <Table.Cell data-testid={TEST_IDS.totalCell} justify="end">
        {formatRupees(bill.grandTotalPaise)}
      </Table.Cell>
      <Table.Cell>
        {bill.status === "cancelled" ? (
          <StatusBadge
            testId={TEST_IDS.cancelledBadge}
            role="danger"
            label={uiText.status.cancelled}
          />
        ) : (
          <Text data-testid={TEST_IDS.postedText} color="gray">
            {uiText.bills.posted}
          </Text>
        )}
      </Table.Cell>
    </Table.Row>
  );
}
