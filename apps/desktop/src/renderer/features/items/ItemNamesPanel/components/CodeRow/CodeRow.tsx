import { Button, Flex, Text } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import type { ICodeRowProps } from "./types";
import { CODE_ROW_TEST_IDS as TEST_IDS } from "./constants";

/** One name or code, what it is, and Remove (T049). */
export function CodeRow({ value, detail, onRemove, isDisabled }: ICodeRowProps) {
  return (
    <Flex gap="3" align="center" justify="between">
      <Flex gap="3" align="baseline">
        <Text data-testid={TEST_IDS.valueText} weight="medium">
          {value}
        </Text>
        <Text data-testid={TEST_IDS.detailText} size="2" color="gray">
          {detail}
        </Text>
      </Flex>
      <Button
        data-testid={TEST_IDS.removeButton}
        size="1"
        variant="ghost"
        color="gray"
        aria-label={uiText.names.remove.replace("{value}", value)}
        disabled={isDisabled}
        onClick={onRemove}
      >
        {uiText.names.removeButton}
      </Button>
    </Flex>
  );
}
