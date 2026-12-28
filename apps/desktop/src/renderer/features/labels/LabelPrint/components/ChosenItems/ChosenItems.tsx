import { Button, Flex, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IChosenItemsProps } from "./types";

/** The items chosen for labels; a tap takes one off again (T081). */
export function ChosenItems({ items, onRemove }: IChosenItemsProps) {
  const text = uiText.labels;
  return (
    <Flex direction="column" gap="2">
      <Text weight="bold">{fillText(text.chosen, { count: items.length })}</Text>
      <Flex gap="2" wrap="wrap">
        {items.map((item) => (
          <Button
            key={item.id}
            size="2"
            variant="outline"
            color="gray"
            aria-label={`${text.remove}: ${item.name}`}
            onClick={() => onRemove(item.id)}
          >
            {item.name}
          </Button>
        ))}
      </Flex>
    </Flex>
  );
}
