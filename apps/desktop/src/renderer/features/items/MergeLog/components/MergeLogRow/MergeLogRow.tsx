import { Table } from "@radix-ui/themes";
import { businessDateOf } from "@shopos/core";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { reversalDaysLeft } from "../../reversalDaysLeft";
import { ReverseCell } from "../ReverseCell";
import type { IMergeLogRowProps } from "./types";
import { MERGE_LOG_ROW_TEST_IDS as TEST_IDS } from "./constants";

/** One merge: what went into what, when, and whether and for how long it can be reversed. */
export function MergeLogRow({ merge, nowMs, timeZone, ...reverse }: IMergeLogRowProps) {
  const name = fillText(uiText.mergeLog.mergedInto, {
    merged: merge.mergedName,
    survivor: merge.survivorName,
  });
  return (
    <Table.Row>
      <Table.RowHeaderCell data-testid={TEST_IDS.nameRowHeader}>{name}</Table.RowHeaderCell>
      <Table.Cell data-testid={TEST_IDS.dateCell}>
        {businessDateOf(merge.createdAt, timeZone)}
      </Table.Cell>
      <Table.Cell>
        <ReverseCell
          isReversed={merge.isReversed}
          daysLeft={reversalDaysLeft(merge.reversibleUntil, nowMs)}
          {...reverse}
        />
      </Table.Cell>
    </Table.Row>
  );
}
