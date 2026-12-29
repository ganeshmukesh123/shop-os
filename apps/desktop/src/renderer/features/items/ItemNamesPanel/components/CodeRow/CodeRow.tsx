import { Button, Flex, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { ICodeRowProps } from "./types";
import { CODE_ROW_TEST_IDS as TEST_IDS } from "./constants";

/** One name or code, its inline pickers, and Remove (T049). */
export function CodeRow({ value, controls, onRemove, isDisabled }: ICodeRowProps) {
  return (
    <Flex gap="2" align="center" justify="between" wrap="wrap">
      <Flex gap="2" align="center" wrap="wrap">
        <Text data-testid={TEST_IDS.valueText} weight="medium">
          {value}
        </Text>
        {controls}
      </Flex>
      <Button
        data-testid={TEST_IDS.removeButton}
        size="1"
        variant="ghost"
        color="gray"
        aria-label={fillText(uiText.names.remove, { value })}
        disabled={isDisabled}
        onClick={onRemove}
      >
        {uiText.names.removeButton}
      </Button>
    </Flex>
  );
}
