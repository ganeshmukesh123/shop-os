import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";

const TEXT = uiText.itemList;

/**
 * The count beside the search. Rows that are all single items: "3 items". When a family row
 * holds several items: "5 items in 2 rows", so "items" never counts a family as one.
 */
export function describeCount(rowCount: number, itemCount: number): string {
  const isOneRowPerItem = rowCount === itemCount;
  if (isOneRowPerItem) {
    return rowCount === 1 ? TEXT.itemCountOne : fillText(TEXT.itemCount, { count: rowCount });
  }
  return rowCount === 1
    ? fillText(TEXT.itemsInOneRow, { items: itemCount })
    : fillText(TEXT.itemsInRows, { items: itemCount, rows: rowCount });
}
