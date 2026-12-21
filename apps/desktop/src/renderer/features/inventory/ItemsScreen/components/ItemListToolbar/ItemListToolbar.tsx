import { useRef, type KeyboardEvent } from "react";
import { Box, Flex, Text, TextField } from "@radix-ui/themes";
import { ITEM_LIST_MAX_QUERY_LENGTH } from "@shopos/core";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { ItemViewSwitch } from "./components/ItemViewSwitch";
import { ITEM_LIST_TOOLBAR_TEST_IDS as TEST_IDS } from "./constants";
import { useSlashToFocus } from "./hooks/useSlashToFocus";
import type { IItemListToolbarProps } from "./types";

const TEXT = uiText.itemList;

/** The Items search ("/" jumps to it, FR-007) and the By family / Flat list switch (FR-010). */
export function ItemListToolbar(props: IItemListToolbarProps) {
  const { query, onQueryChange, total, view, onViewChange } = props;
  const searchRef = useRef<HTMLInputElement>(null);
  useSlashToFocus(searchRef);
  const countText = total === 1 ? TEXT.itemCountOne : fillText(TEXT.itemCount, { count: total });
  const handleSearchKeyDown = (keyboardEvent: KeyboardEvent<HTMLInputElement>) => {
    if (keyboardEvent.key === "ArrowDown") {
      keyboardEvent.preventDefault();
      props.onMoveIntoList();
    }
  };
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
          onKeyDown={handleSearchKeyDown}
        />
      </Box>
      <Text data-testid={TEST_IDS.countText} size="2" color="gray">
        {countText}
      </Text>
      <ItemViewSwitch view={view} onViewChange={onViewChange} />
    </Flex>
  );
}
