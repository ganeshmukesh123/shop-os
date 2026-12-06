import { Box, Button, Flex, Text, TextField } from "@radix-ui/themes";
import { StatusBadge } from "../../../../../shared/components/StatusBadge";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { MERGE_LOG_ERROR_ID } from "../../constants";
import type { IReasonBoxProps, IReverseCellProps } from "./types";

/** The box for why the merge is reversed, and the button that confirms it. */
function ReasonBox({ reason, isReasonMissing, onReason, onConfirm }: IReasonBoxProps) {
  const text = uiText.mergeLog;
  return (
    <Flex gap="2" align="center" wrap="wrap">
      <Box width={LAYOUT.reasonFieldWidth}>
        <TextField.Root
          aria-label={text.reason}
          placeholder={uiText.placeholders.merge.reverseReason}
          value={reason}
          {...invalidFieldProps(isReasonMissing, MERGE_LOG_ERROR_ID)}
          onChange={(event) => onReason(event.target.value)}
        />
      </Box>
      <Button size="2" color="amber" onClick={onConfirm}>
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
  ...actions
}: IReverseCellProps) {
  const text = uiText.mergeLog;
  if (isReversed) return <StatusBadge role="neutral" label={text.reversed} />;
  if (daysLeft === 0)
    return (
      <Text size="2" color="gray">
        {text.closed}
      </Text>
    );
  const daysText =
    daysLeft === 1 ? text.oneDayLeft : text.daysLeft.replace("{days}", String(daysLeft));
  return isReversing ? (
    <ReasonBox
      reason={reason}
      isReasonMissing={isReasonMissing}
      onReason={actions.onReason}
      onConfirm={actions.onConfirm}
    />
  ) : (
    <Flex gap="2" align="center">
      <Button size="2" variant="soft" onClick={actions.onStartReverse}>
        {text.reverse}
      </Button>
      <Text size="2" color="gray">
        {daysText}
      </Text>
    </Flex>
  );
}
