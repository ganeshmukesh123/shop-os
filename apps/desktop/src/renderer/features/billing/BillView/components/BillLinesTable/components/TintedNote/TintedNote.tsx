import { Flex, Text } from "@radix-ui/themes";
import { tintMixText } from "@shopos/core";
import { StatusBadge } from "../../../../../../../shared/components/StatusBadge";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";
import type { ITintedNoteProps } from "./types";
import { TINTED_NOTE_TEST_IDS as TEST_IDS } from "./constants";

/** Under a tinted can: what was mixed per can, and a badge that it cannot be returned (T067). */
export function TintedNote({ colorants }: ITintedNoteProps) {
  const text = uiText.bill.tint;
  return (
    <Flex direction="column" gap="1" mt="1">
      <Text data-testid={TEST_IDS.mixText} size="2" color="gray">
        {fillText(text.perCan, { mix: tintMixText(colorants) })}
      </Text>
      <StatusBadge testId={TEST_IDS.nonReturnableBadge} role="neutral" label={text.nonReturnable} />
    </Flex>
  );
}
