import { useState } from "react";
import { Flex, Text } from "@radix-ui/themes";
import type { ItemTile } from "@shopos/core";
import { ItemList } from "./components/ItemList";
import { ItemListToolbar } from "./components/ItemListToolbar";
import { ItemsScreenHeader } from "./components/ItemsScreenHeader";
import { ItemsScreenDialogs } from "./components/ItemsScreenDialogs";
import { ListedItemActions } from "./components/ListedItemActions";
import { ItemTiles } from "./components/ItemTiles";
import { useItemsList } from "./hooks/useItemsList";
import { useItemsScreenDialogs } from "./hooks/useItemsScreenDialogs";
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

  return (
    <Flex direction="column" gap="3">
      <ItemsScreenHeader
        onAdd={dialogs.openAdd}
        onChanged={reload}
        onOpenExisting={(duplicate) => setQuery(duplicate.displayName)}
      />
      <ItemTiles counts={counts} chosenTile={chosenTile} onChoose={setChosenTile} />
      <ItemListToolbar query={query} onQueryChange={setQuery} total={total} />
      <ItemList
        rows={rows}
        renderActions={(row) => (
          <ListedItemActions row={row} dialogs={dialogs} onChanged={reload} />
        )}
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
