import { Flex, Text, TextArea } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import type { IReasonFieldProps } from "./types";
import { REASON_FIELD_TEST_IDS as TEST_IDS } from "./constants";

/** The required reason for a merge, and what went wrong if anything did (spec 002 T051). */
export function ReasonField({ reason, error, onReason }: IReasonFieldProps) {
  const text = uiText.merge;
  return (
    <Flex direction="column" gap="3">
      <Text as="label" size="2" weight="medium">
        {text.reason}
        <TextArea
          data-testid={TEST_IDS.reasonInput}
          mt="1"
          placeholder={uiText.placeholders.merge.reason}
          value={reason}
          onChange={(event) => onReason(event.target.value)}
        />
      </Text>
      {error && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
          {error}
        </StatusMessage>
      )}
    </Flex>
  );
}
