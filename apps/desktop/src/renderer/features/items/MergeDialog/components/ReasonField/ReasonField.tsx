import { Flex, Text, TextArea } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { MERGE_REASON_ERROR_ID } from "./constants";
import type { IReasonFieldProps } from "./types";

/** The required reason for a merge, and what went wrong if anything did (spec 002 T051). */
export function ReasonField({ reason, error, onReason }: IReasonFieldProps) {
  const text = uiText.merge;
  const isReasonMissing = error === text.reasonRequired && reason.trim() === "";
  return (
    <Flex direction="column" gap="3">
      <Text as="label" size="2" weight="medium">
        {text.reason}
        <TextArea
          mt="1"
          placeholder={uiText.placeholders.merge.reason}
          value={reason}
          {...invalidFieldProps(isReasonMissing, MERGE_REASON_ERROR_ID)}
          onChange={(event) => onReason(event.target.value)}
        />
      </Text>
      {error && (
        <StatusMessage id={MERGE_REASON_ERROR_ID} role="danger" label={text.errorLabel}>
          {error}
        </StatusMessage>
      )}
    </Flex>
  );
}
