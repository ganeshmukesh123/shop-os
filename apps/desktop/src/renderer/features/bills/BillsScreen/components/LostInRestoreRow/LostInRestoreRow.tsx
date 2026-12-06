import { Table, Text } from "@radix-ui/themes";
import { StatusBadge } from "../../../../../shared/components/StatusBadge/StatusBadge";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { ILostInRestoreRowProps } from "./types";
import { LOST_IN_RESTORE_ROW_TEST_IDS as TEST_IDS } from "./constants";

/**
 * A run of bill numbers a restore lost, in the bill list so the owner sees why they are missing
 * (FR-013b). It says "Lost in restore" in words, and when the run is only a guess says so.
 */
export function LostInRestoreRow({ gap }: ILostInRestoreRowProps) {
  const text = uiText.bills;
  return (
    <Table.Row>
      <Table.RowHeaderCell data-testid={TEST_IDS.billNumbersRowHeader}>
        {fillText(text.lostRange, { from: gap.fromNumber, to: gap.toNumber })}
      </Table.RowHeaderCell>
      <Table.Cell>{new Date(gap.recordedAt).toLocaleString()}</Table.Cell>
      <Table.Cell colSpan={3}>
        {gap.isEstimated && (
          <Text data-testid={TEST_IDS.blockText} size="2" color="gray">
            {text.lostEstimated}
          </Text>
        )}
      </Table.Cell>
      <Table.Cell>
        <StatusBadge
          testId={TEST_IDS.lostInRestoreBadge}
          role="warning"
          label={text.lostInRestore}
        />
      </Table.Cell>
    </Table.Row>
  );
}
