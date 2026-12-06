import { Text } from "@radix-ui/themes";
import { formatSignedRupees } from "@shopos/core";
import { uiText } from "../../../shared/text/strings";
import type { IRoundOffLineProps } from "./RoundOffLine.types";
import { ROUND_OFF_LINE_TEST_IDS as TEST_IDS } from "./constants";

/** The signed round-off between the bill discount and the grand total; nothing when it is zero (FR-010a). */
export function RoundOffLine({ roundOffPaise }: IRoundOffLineProps) {
  const hasRoundOff = roundOffPaise !== 0;
  return (
    hasRoundOff && (
      <Text data-testid={TEST_IDS.roundOffText}>
        {uiText.bill.roundOff}: {formatSignedRupees(roundOffPaise)}
      </Text>
    )
  );
}
