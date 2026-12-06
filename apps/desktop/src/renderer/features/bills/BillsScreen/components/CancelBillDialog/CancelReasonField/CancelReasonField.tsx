import { Flex, Text, TextField } from "@radix-ui/themes";
import { uiText } from "../../../../../../shared/text/strings";
import { CANCEL_REASON_MAX_LENGTH } from "../constants";
import type { ICancelReasonFieldProps } from "./types";
import { CANCEL_REASON_FIELD_TEST_IDS as TEST_IDS } from "./constants";

/** The required "Reason" field, focused when the dialog opens. */
export function CancelReasonField({ reason, onChange, isDisabled }: ICancelReasonFieldProps) {
  return (
    <Flex direction="column" gap="1" mt="3">
      <Text as="label" htmlFor="cancel-reason" size="2" weight="bold">
        {uiText.bills.cancel.reason}
      </Text>
      <TextField.Root
        data-testid={TEST_IDS.reasonInput}
        id="cancel-reason"
        size="3"
        autoFocus
        maxLength={CANCEL_REASON_MAX_LENGTH}
        disabled={isDisabled}
        value={reason}
        placeholder={uiText.placeholders.bills.cancelReason}
        onChange={(changeEvent) => onChange(changeEvent.target.value)}
      />
    </Flex>
  );
}
