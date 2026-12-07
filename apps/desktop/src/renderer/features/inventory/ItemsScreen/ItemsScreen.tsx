import { useState } from "react";
import { Flex, Text } from "@radix-ui/themes";
import type { ILikelyDuplicate, ItemTile } from "@shopos/core";
import { ItemList } from "./components/ItemList";
import { ItemListToolbar } from "./components/ItemListToolbar";
import { ItemsScreenHeader } from "./components/ItemsScreenHeader";
import { ItemsScreenDialogs } from "./components/ItemsScreenDialogs";
import { ItemRowActions } from "./components/ItemRowActions";
import { ItemTiles } from "./components/ItemTiles";
import { useItemActionHandlers } from "./hooks/useItemActionHandlers";
import { useItemsList } from "./hooks/useItemsList";
import { useItemsScreenDialogs } from "./hooks/useItemsScreenDialogs";
import { toListedItem } from "./listedItems";
import { ITEMS_SCREEN_TEST_IDS as TEST_IDS } from "./constants";

/** The Items screen (spec 021): tiles, the search, two-line rows and their dialogs. */
export function ItemsScreen() {
  const [query, setQuery] = useState("");
  const [chosenTile, setChosenTile] = useState<ItemTile>("allActive");
  const { rows, total, counts, isEmpty, emptyText, reload } = useItemsList({
    tile: chosenTile,
    query,
  });
  const dialogs = useItemsScreenDialogs();
  const handlersFor = useItemActionHandlers(dialogs, reload);
  // A likely duplicate is always an active item, so it is looked for among the active ones
  const openExisting = (duplicate: ILikelyDuplicate) => {
    setChosenTile("allActive");
    setQuery(duplicate.displayName);
  };

  return (
    <Flex direction="column" gap="3">
      <ItemsScreenHeader onAdd={dialogs.openAdd} onChanged={reload} onOpenExisting={openExisting} />
      <ItemTiles counts={counts} chosenTile={chosenTile} onChoose={setChosenTile} />
      <ItemListToolbar query={query} onQueryChange={setQuery} total={total} />
      <ItemList
        rows={rows}
        renderActions={(row) => {
          const item = toListedItem(row);
          return <ItemRowActions item={item} {...handlersFor(item)} />;
        }}
      />
      {isEmpty && (
        <Text data-testid={TEST_IDS.emptyText} color="gray">
          {emptyText}
        </Text>
      )}
      <ItemsScreenDialogs dialogs={dialogs} onChanged={reload} />
    </Flex>
  );
}
