import { useRef } from "react";
import { Box, Flex, Text, TextField } from "@radix-ui/themes";
import { ITEM_LIST_MAX_QUERY_LENGTH } from "@shopos/core";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { ITEM_LIST_TOOLBAR_TEST_IDS as TEST_IDS } from "./constants";
import { useSlashToFocus } from "./hooks/useSlashToFocus";
import type { IItemListToolbarProps } from "./types";

const TEXT = uiText.itemList;

/** The Items search: name, item code or search name; "/" jumps to it (spec 021 FR-007). */
export function ItemListToolbar({ query, onQueryChange, total }: IItemListToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  useSlashToFocus(searchRef);
  const countText = total === 1 ? TEXT.itemCountOne : fillText(TEXT.itemCount, { count: total });
  return (
    <Flex gap="4" align="center" wrap="wrap">
      <Box width={LAYOUT.searchFieldWidth}>
        <TextField.Root
          ref={searchRef}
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
    </Flex>
  );
}
