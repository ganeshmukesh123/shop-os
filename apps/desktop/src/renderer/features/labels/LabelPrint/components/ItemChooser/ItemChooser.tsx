import { Button, Flex, Text, TextField } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { ChosenItems } from "../ChosenItems";
import type { IItemChooserProps } from "./types";
import { ITEM_CHOOSER_TEST_IDS as TEST_IDS } from "./constants";

/** Find items by name and add them; the chosen ones are listed below (T081). */
export function ItemChooser({ items }: IItemChooserProps) {
  const text = uiText.labels;
  return (
    <Flex direction="column" gap="2">
      <Text as="label" size="2" weight="medium">
        {text.findItem}
        <TextField.Root
          data-testid={TEST_IDS.searchInput}
          mt="1"
          size="3"
          value={items.query}
          placeholder={uiText.placeholders.labels.findItem}
          onChange={(event) => void items.setQuery(event.target.value)}
        />
      </Text>
      <Flex gap="2" wrap="wrap">
        {items.unchosen.map((item) => (
          <Button
            data-testid={TEST_IDS.addButton}
            key={item.id}
            size="2"
            variant="soft"
            aria-label={`${text.add}: ${item.name}`}
            onClick={() => items.add(item)}
          >
            {`${text.add} ${item.name}`}
          </Button>
        ))}
      </Flex>
      <ChosenItems items={items.chosen} onRemove={items.remove} />
    </Flex>
  );
}
