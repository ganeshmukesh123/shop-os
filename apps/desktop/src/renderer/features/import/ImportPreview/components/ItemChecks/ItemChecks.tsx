import { Flex, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import type { IItemChecksProps } from "./types";
import { ITEM_CHECKS_TEST_IDS as TEST_IDS } from "./constants";

/** Possible duplicates, units the shop lacks, and rows it already has (spec 002 T080). */
export function ItemChecks({ preview }: IItemChecksProps) {
  const text = uiText.importFile;
  const groups = preview.duplicateGroups.map((group) =>
    group.existing.length === 0
      ? text.twinRows.replace("{rows}", group.rows.join(", "))
      : text.likeExisting
          .replace("{rows}", group.rows.join(", "))
          .replace("{items}", group.existing.map((item) => item.displayName).join(", ")),
  );
  const notes = [
    ...(preview.missingUnits.length > 0
      ? [text.missingUnits.replace("{units}", preview.missingUnits.join(", "))]
      : []),
    ...(preview.alreadyInShop.length > 0
      ? [text.alreadyInShop.replace("{count}", String(preview.alreadyInShop.length))]
      : []),
  ];
  return (
    <Flex direction="column" gap="2">
      {groups.length > 0 && <Text weight="bold">{text.duplicatesTitle}</Text>}
      {groups.map((group) => (
        <Text data-testid={TEST_IDS.groupText} key={group}>
          {group}
        </Text>
      ))}
      {notes.map((note) => (
        <StatusMessage
          testId={TEST_IDS.noteMessage}
          key={note}
          role="warning"
          label={text.issuesLabel}
        >
          {note}
        </StatusMessage>
      ))}
    </Flex>
  );
}
