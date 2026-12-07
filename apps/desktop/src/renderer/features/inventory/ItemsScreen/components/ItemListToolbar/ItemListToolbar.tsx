import { Box, Flex, Text, TextField } from "@radix-ui/themes";
import { ITEM_LIST_MAX_QUERY_LENGTH } from "@shopos/core";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { uiText } from "../../../../../shared/text/strings";
import { ItemViewSwitch } from "./components/ItemViewSwitch";
import { countText as describeCount } from "./countText";
import { ITEM_LIST_TOOLBAR_TEST_IDS as TEST_IDS } from "./constants";
import type { IItemListToolbarProps } from "./types";

const TEXT = uiText.itemList;

/** The Items search (FR-007) and the By family / Flat list switch (FR-010). */
export function ItemListToolbar(props: IItemListToolbarProps) {
  const { query, onQueryChange, total, itemTotal, view, onViewChange } = props;
  const countText = describeCount(total, itemTotal);
  return (
    <Flex gap="4" align="center" wrap="wrap">
      <Box width={LAYOUT.searchFieldWidth}>
        <TextField.Root
          data-testid={TEST_IDS.searchInput}
          size="2"
          placeholder={TEXT.search}
          aria-label={TEXT.searchLabel}
          maxLength={ITEM_LIST_MAX_QUERY_LENGTH}
          value={query}
          onChange={(changeEvent) => onQueryChange(changeEvent.target.value)}
        />
      </Box>
      <Text data-testid={TEST_IDS.countText} size="2" color="gray">
        {countText}
      </Text>
      <ItemViewSwitch view={view} onViewChange={onViewChange} />
    </Flex>
  );
}
