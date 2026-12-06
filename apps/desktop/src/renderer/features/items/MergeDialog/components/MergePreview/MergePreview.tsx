import { Flex, Text } from "@radix-ui/themes";
import { formatQuantity } from "@shopos/core";
import { uiText } from "../../../../../shared/text/strings";
import type { IMergePreviewProps } from "./types";
import { MERGE_PREVIEW_TEST_IDS as TEST_IDS } from "./constants";

/** What a merge will do, in the shop's words, before it is done (spec 002 T051). */
export function MergePreview({ merged, survivor }: IMergePreviewProps) {
  const text = uiText.merge;
  const moves = text.moves
    .replace("{quantity}", formatQuantity(merged.stockMilli))
    .replaceAll("{unit}", survivor.unit)
    .replace("{survivor}", survivor.name)
    .replace("{total}", formatQuantity(survivor.stockMilli + merged.stockMilli));
  return (
    <Flex direction="column" gap="1">
      <Text data-testid={TEST_IDS.movesText}>{moves}</Text>
      <Text data-testid={TEST_IDS.billsStayText} color="gray">
        {text.billsStay.replace("{item}", merged.name)}
      </Text>
    </Flex>
  );
}
