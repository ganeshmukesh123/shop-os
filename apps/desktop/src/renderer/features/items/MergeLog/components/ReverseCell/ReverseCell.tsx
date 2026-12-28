import { Box, Button, Flex, Text, TextField } from "@radix-ui/themes";
import { StatusBadge } from "../../../../../shared/components/StatusBadge";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IReasonBoxProps, IReverseCellProps } from "./types";
import { REVERSE_CELL_TEST_IDS as TEST_IDS } from "./constants";

/** The box for why the merge is reversed, and the button that confirms it. */
function ReasonBox({ reason, isReasonMissing, errorId, onReason, onConfirm }: IReasonBoxProps) {
  const text = uiText.mergeLog;
  return (
    <Flex gap="2" align="center" wrap="wrap">
      <Box width={LAYOUT.reasonFieldWidth}>
        <TextField.Root
          data-testid={TEST_IDS.reasonInput}
          aria-label={text.reason}
          placeholder={uiText.placeholders.merge.reverseReason}
          value={reason}
          {...invalidFieldProps(isReasonMissing, errorId)}
          onChange={(event) => onReason(event.target.value)}
        />
      </Box>
      <Button
        data-testid={TEST_IDS.confirmReverseButton}
        size="2"
        color="amber"
        onClick={onConfirm}
      >
        {text.confirm}
      </Button>
    </Flex>
  );
}

/** Reversed, closed, Reverse with the days left, or the open reason box (spec 002 T051). */
export function ReverseCell({
  isReversed,
  daysLeft,
  isReversing,
  reason,
  isReasonMissing,
  errorId,
  ...actions
}: IReverseCellProps) {
  const text = uiText.mergeLog;
  if (isReversed)
    return <StatusBadge testId={TEST_IDS.reversedBadge} role="neutral" label={text.reversed} />;
  if (daysLeft === 0)
    return (
      <Text data-testid={TEST_IDS.expiredText} size="2" color="gray">
        {text.closed}
      </Text>
    );
  const daysText = daysLeft === 1 ? text.oneDayLeft : fillText(text.daysLeft, { days: daysLeft });
  return isReversing ? (
    <ReasonBox
      reason={reason}
      isReasonMissing={isReasonMissing}
      errorId={errorId}
      onReason={actions.onReason}
      onConfirm={actions.onConfirm}
    />
  ) : (
    <Flex gap="2" align="center">
      <Button
        data-testid={TEST_IDS.reverseButton}
        size="2"
        variant="soft"
        onClick={actions.onStartReverse}
      >
        {text.reverse}
      </Button>
      <Text data-testid={TEST_IDS.daysLeftText} size="2" color="gray">
        {daysText}
      </Text>
    </Flex>
  );
}
