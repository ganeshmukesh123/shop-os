import { Flex, Kbd, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { ITEMS_KEY_HINTS_TEST_IDS as TEST_IDS } from "./constants";

/** The Items screen's keys under the list: "/ search", "A adjust stock" (design board 2). */
export function ItemsKeyHints() {
  return (
    <Flex
      data-testid={TEST_IDS.bar}
      role="note"
      aria-label={uiText.itemList.keyHintsLabel}
      gap="4"
      wrap="wrap"
      className="shopos-key-hints"
    >
      {uiText.itemList.keyHints.map((keyHint) => (
        <Text data-testid={TEST_IDS.hint} key={keyHint.action} size="1" color="gray">
          {keyHint.keys.map((keyName) => (
            <Kbd key={keyName}>{keyName}</Kbd>
          ))}
          {` ${keyHint.action}`}
        </Text>
      ))}
    </Flex>
  );
}
