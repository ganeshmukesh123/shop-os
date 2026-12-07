import { useState } from "react";
import { Flex } from "@radix-ui/themes";
import type { ILikelyDuplicate, ItemTile } from "@shopos/core";
import { useItemsView } from "../hooks/useItemsView";
import { ItemListToolbar } from "./components/ItemListToolbar";
import { ItemsScreenHeader } from "./components/ItemsScreenHeader";
import { ItemsScreenDialogs } from "./components/ItemsScreenDialogs";
import { ItemsScreenList } from "./components/ItemsScreenList";
import { ItemTiles } from "./components/ItemTiles";
import { useItemActionHandlers } from "./hooks/useItemActionHandlers";
import { useItemsList } from "./hooks/useItemsList";
import { useItemsScreenDialogs } from "./hooks/useItemsScreenDialogs";
import { useOpenFamily } from "./hooks/useOpenFamily";

/** The Items screen (spec 021): tiles, the search, the view switch, rows, family grids, dialogs. */
export function ItemsScreen() {
  const [query, setQuery] = useState("");
  const [chosenTile, setChosenTile] = useState<ItemTile>("allActive");
  const { view, chooseView } = useItemsView();
  const list = useItemsList({ tile: chosenTile, query, view });
  const dialogs = useItemsScreenDialogs();
  // A likely duplicate is always an active item, so it is looked for among the active ones
  const openExisting = (duplicate: ILikelyDuplicate) => {
    setChosenTile("allActive");
    setQuery(duplicate.displayName);
  };
  const handlersFor = useItemActionHandlers(dialogs, list.reload);
  const openFamily = useOpenFamily();

  return (
    <Flex direction="column" gap="3">
      <ItemsScreenHeader
        onAdd={dialogs.openAdd}
        onChanged={list.reload}
        onOpenExisting={openExisting}
      />
      <ItemTiles counts={list.counts} chosenTile={chosenTile} onChoose={setChosenTile} />
      <ItemListToolbar
        query={query}
        onQueryChange={setQuery}
        total={list.total}
        itemTotal={list.itemTotal}
        view={view}
        onViewChange={chooseView}
      />
      <ItemsScreenList
        list={list}
        handlersFor={handlersFor}
        openFamily={openFamily}
        onEditFamily={dialogs.openEditFamily}
      />
      <ItemsScreenDialogs dialogs={dialogs} onChanged={list.reload} />
    </Flex>
  );
}
