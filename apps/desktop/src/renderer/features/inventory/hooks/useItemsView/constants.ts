import type { ItemListView } from "@shopos/core";

/** Where the Items view is remembered on this computer (contracts/items-screen.md Storage). */
export const ITEMS_VIEW_STORAGE_KEY = "shopos.itemsView";
export const DEFAULT_ITEMS_VIEW: ItemListView = "byFamily";
