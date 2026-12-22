import { Box, Flex, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../shared/text/strings";
import { familyUnitOf, lockReasonOf } from "../../../../editFamilyDraft";
import { FAMILY_DETAILS_FIELDS_TEST_IDS as TEST_IDS } from "../../constants";
import type { ILockedKindAndUnitProps, IReadOnlyValueProps } from "../../types";

const TEXT = uiText.editFamily;

function ReadOnlyValue({ label, value, testId }: IReadOnlyValueProps) {
  return (
    <Box flexGrow="1">
      <Text as="div" size="2" weight="bold" mb="1">
        {label}
      </Text>
      <Text data-testid={testId} size="2">
        {value}
      </Text>
    </Box>
  );
}

/** Kind and unit as words, not fields, and why they cannot change (spec 021 FR-015, D5). */
export function LockedKindAndUnit({ detail }: ILockedKindAndUnitProps) {
  const kindWord = uiText.family.kinds[detail.family.kind];
  const unit = familyUnitOf(detail);
  return (
    <Flex direction="column" gap="1">
      <Flex gap="3">
        <ReadOnlyValue label={TEXT.kind} value={kindWord} testId={TEST_IDS.kindText} />
        <ReadOnlyValue label={TEXT.unit} value={unit} testId={TEST_IDS.unitText} />
      </Flex>
      <Text data-testid={TEST_IDS.lockReasonText} size="1" color="gray">
        {lockReasonOf(detail)}
      </Text>
    </Flex>
  );
}
