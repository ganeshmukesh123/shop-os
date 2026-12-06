import { ITEM_LIST_VIEWS, type ItemListView } from "@shopos/core";
import { DEFAULT_ITEMS_VIEW, ITEMS_VIEW_STORAGE_KEY } from "./constants";

const isItemListView = (value: string | null): value is ItemListView =>
  (ITEM_LIST_VIEWS as readonly (string | null)[]).includes(value);

/** The saved view; a missing or unknown value, or a storage that cannot be read, is By family. */
export function readItemsView(): ItemListView {
  try {
    const savedView = window.localStorage.getItem(ITEMS_VIEW_STORAGE_KEY);
    return isItemListView(savedView) ? savedView : DEFAULT_ITEMS_VIEW;
  } catch {
    return DEFAULT_ITEMS_VIEW;
  }
}

/** Saves the view; a failed write is ignored, the view still changes for this session. */
export function saveItemsView(view: ItemListView): void {
  try {
    window.localStorage.setItem(ITEMS_VIEW_STORAGE_KEY, view);
  } catch {
    // Storage full or disabled: nothing to do.
  }
}
