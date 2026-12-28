import { useState } from "react";
import { Flex } from "@radix-ui/themes";
import type { ILikelyDuplicate, ItemTile } from "@shopos/core";
import { useItemsView } from "../hooks/useItemsView";
import { ItemListToolbar } from "./components/ItemListToolbar";
import { ItemsKeyHints } from "./components/ItemsKeyHints";
import { ItemsScreenHeader } from "./components/ItemsScreenHeader";
import { ItemsScreenDialogs } from "./components/ItemsScreenDialogs";
import { ItemsScreenList } from "./components/ItemsScreenList";
import { ItemTiles } from "./components/ItemTiles";
import { useItemActionHandlers } from "./hooks/useItemActionHandlers";
import { useItemsList } from "./hooks/useItemsList";
import { useItemsScreenDialogs } from "./hooks/useItemsScreenDialogs";
import { useMoveIntoList } from "./hooks/useMoveIntoList";
import { useOpenFamily } from "./hooks/useOpenFamily";

function useItemsScreenState() {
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
  const openFamily = useOpenFamily(`${chosenTile}|${view}|${query}`);
  const { listRef, moveIntoList } = useMoveIntoList(list.rows, openFamily.openAt);
  return {
    query,
    setQuery,
    chosenTile,
    setChosenTile,
    view,
    chooseView,
    list,
    dialogs,
    openExisting,
    handlersFor,
    openFamily,
    listRef,
    moveIntoList,
  };
}

/** The Items screen (spec 021): tiles, the search, the view switch, rows, family grids, dialogs. */
export function ItemsScreen() {
  const state = useItemsScreenState();
  return (
    <Flex direction="column" gap="3">
      <ItemsScreenHeader
        onAdd={state.dialogs.openAdd}
        onChanged={state.list.reload}
        onOpenExisting={state.openExisting}
      />
      <ItemTiles
        counts={state.list.counts}
        chosenTile={state.chosenTile}
        onChoose={state.setChosenTile}
      />
      <ItemListToolbar
        query={state.query}
        onQueryChange={state.setQuery}
        total={state.list.total}
        itemTotal={state.list.itemTotal}
        view={state.view}
        onViewChange={state.chooseView}
        onMoveIntoList={state.moveIntoList}
      />
      <ItemsScreenList
        list={state.list}
        handlersFor={state.handlersFor}
        openFamily={state.openFamily}
        listRef={state.listRef}
        onEditFamily={state.dialogs.openEditFamily}
      />
      <ItemsKeyHints />
      <ItemsScreenDialogs dialogs={state.dialogs} onChanged={state.list.reload} />
    </Flex>
  );
}
