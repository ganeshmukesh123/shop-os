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
  columns: { item: "Item", price: "Price (₹)", stock: "Stock" },
  detailSeparator: " · ",
  needsCorrectionWords: "Needs correction: stock below zero",
  inactiveWord: "Inactive",
  viewLabel: "Show items as",
  views: { byFamily: "By family", flat: "Flat list" },
  countUnknown: "–",
};
