import { useState } from "react";
import type { ItemListView } from "@shopos/core";
import { readItemsView, saveItemsView } from "./itemsViewStorage";

/** By family or Flat list, remembered on this computer across restarts (spec 021 research D7). */
export function useItemsView() {
  const [view, setView] = useState<ItemListView>(readItemsView);
  const chooseView = (chosenView: ItemListView) => {
    setView(chosenView);
    saveItemsView(chosenView);
  };
  return { view, chooseView };
}
