/**
 * Screen text for the Items screen's tiles and list (spec 021). Part of uiText (strings.ts), kept in
 * its own file because strings.ts is over its line limit.
 */
export const itemListText = {
  tilesLabel: "Show items",
  tiles: {
    allActive: "All active items",
    needsCorrection: "Needs correction",
    families: "Families",
    inactive: "Inactive",
  },
  emptyByTile: {
    allActive: "No items yet. Add your first item.",
    needsCorrection: "No item needs correction.",
    families: "No families yet.",
    inactive: "No inactive items.",
  },
  noMatch: "No items match.",
  search: "Search name, code or alias ( / )",
  searchLabel: "Search name, code or alias",
  itemCount: "{count} items",
  itemCountOne: "1 item",
  /** By family, when a family row holds several items */
  itemsInRows: "{items} items in {rows} rows",
  itemsInOneRow: "{items} items in 1 row",
  columns: { item: "Item", price: "Price (₹)", stock: "Stock" },
  detailSeparator: " · ",
  needsCorrectionWords: "Needs correction: stock below zero",
  inactiveWord: "Inactive",
  viewLabel: "Show items as",
  views: { byFamily: "By family", flat: "Flat list" },
  countUnknown: "–",
  /** Beside "Needs correction" on its tile, so it reads as a warning without colour */
  warningMark: "⚠",
  keyHintsLabel: "Keys on this screen",
  /** The key bar under the list (design board 2): only active bindings on this screen */
  keyHints: [
    { keys: ["/"], action: "search" },
    { keys: ["↓"], action: "into list" },
    { keys: ["↑", "↓", "←", "→"], action: "grid cells" },
    { keys: ["Enter"], action: "edit cell" },
    { keys: ["A"], action: "adjust cell" },
    { keys: ["H"], action: "history" },
    { keys: ["Esc"], action: "back to family" },
    { keys: ["Ctrl+B"], action: "hide or show menu" },
  ],
};
