import { Text, TextArea } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import type { IReasonFieldProps } from "./types";
import { REASON_FIELD_TEST_IDS as TEST_IDS } from "./constants";

/** The required reason for a merge (spec 002 T051). */
export function ReasonField({ reason, onReason }: IReasonFieldProps) {
  return (
    <Text as="label" size="2" weight="medium">
      {uiText.merge.reason}
      <TextArea
        data-testid={TEST_IDS.reasonInput}
        mt="1"
        placeholder={uiText.placeholders.merge.reason}
        value={reason}
        onChange={(event) => onReason(event.target.value)}
      />
    </Text>
  );
}
