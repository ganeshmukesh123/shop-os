import { Button, Flex, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { ICodeRowProps } from "./types";

/** One name or code, what it is, and Remove (T049). */
export function CodeRow({ value, detail, onRemove, isDisabled }: ICodeRowProps) {
  return (
    <Flex gap="3" align="center" justify="between">
      <Flex gap="3" align="baseline">
        <Text weight="medium">{value}</Text>
        <Text size="2" color="gray">
          {detail}
        </Text>
      </Flex>
      <Button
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
