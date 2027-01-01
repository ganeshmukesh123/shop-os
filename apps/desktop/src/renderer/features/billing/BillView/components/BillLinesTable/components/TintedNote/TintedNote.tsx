import { Flex, Text } from "@radix-ui/themes";
import { tintMixText, type IMachineTintShade } from "@shopos/core";
import { StatusBadge } from "../../../../../../../shared/components/StatusBadge";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";
import type { ITintedNoteProps } from "./types";
import { TINTED_NOTE_TEST_IDS as TEST_IDS } from "./constants";

function formatShadeNote(shade: IMachineTintShade): string {
  const hasDistinctName = shade.name !== shade.code;
  return hasDistinctName
    ? `${shade.brand} ${shade.code} — ${shade.name}`
    : `${shade.brand} ${shade.code}`;
}

/** Under a tinted line: formula mix (002 T067) or machine shade (020) + Non-returnable badge. */
export function TintedNote({ colorants, shade }: ITintedNoteProps) {
  const text = uiText.bill.tint;
  const hasShade = shade !== undefined && shade !== null;
  const noteText = hasShade
    ? formatShadeNote(shade)
    : fillText(text.perCan, { mix: tintMixText(colorants ?? []) });
  return (
    <Flex direction="column" gap="1" mt="1">
      <Text data-testid={TEST_IDS.mixText} size="2" color="gray">
        {noteText}
      </Text>
      <StatusBadge testId={TEST_IDS.nonReturnableBadge} role="neutral" label={text.nonReturnable} />
    </Flex>
  );
}
