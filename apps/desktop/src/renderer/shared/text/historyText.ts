/** An item's history (spec 002 T096). {item} is filled in. */
export const historyText = {
  open: "History",
  title: "History: {item}",
  description:
    "What changed this item's stock, newest first. Rows of items merged into it are marked.",
  date: "Date",
  what: "What",
  quantity: "Quantity",
  detail: "Bill or note",
  kinds: {
    opening: "Opening stock",
    bill: "Sold on a bill",
    bill_cancel: "Bill cancelled",
    adjustment: "Stock adjusted",
    merge: "Merge",
    merge_reverse: "Merge reversed",
  },
  fromMerged: "from a merged item",
  empty: "No changes yet.",
  errorLabel: "Error",
};
