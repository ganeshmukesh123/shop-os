import { Flex, Text } from "@radix-ui/themes";
import { formatRupees } from "@shopos/core";
import { uiText } from "../../../../../shared/text/strings";
import { RoundOffLine } from "../../../RoundOffLine/RoundOffLine";
import type { IBillTotalsProps } from "./types";
import { BILL_TOTALS_TEST_IDS as TEST_IDS } from "./constants";

/** Lines total, bill discount, round-off and the grand total the customer pays. */
export function BillTotals({ bill }: IBillTotalsProps) {
  return (
    <Flex direction="column" align="end" gap="1">
      <Text data-testid={TEST_IDS.totalText}>
        {uiText.bill.total}: {formatRupees(bill.linesTotalPaise)}
      </Text>
      {bill.billDiscountPaise > 0 && (
        <Text>
          {uiText.bill.billDiscount}: -{formatRupees(bill.billDiscountPaise)}
        </Text>
      )}
      <RoundOffLine roundOffPaise={bill.roundOffPaise} />
      <Text data-testid={TEST_IDS.grandTotalText} size="6" weight="bold">
        {uiText.bill.grandTotal}: {formatRupees(bill.grandTotalPaise)}
      </Text>
    </Flex>
  );
}
