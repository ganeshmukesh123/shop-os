import type { IItemListItemRow, IItemListRow, IItem } from "@shopos/core";

/** One item row as the `Item` the row actions and dialogs take. */
export function toListedItem(row: IItemListItemRow): IItem {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    allowsDecimal: row.allowsDecimal,
    pricePaise: row.pricePaise,
    stockMilli: row.stockMilli,
    active: row.isActive,
    needsCorrection: row.needsCorrection,
    familyId: row.familyId,
  };
}

/** The item rows of a page; family rows are not items. */
export function itemRowsOf(rows: readonly IItemListRow[]): IItemListItemRow[] {
  return rows.flatMap((row) => (row.kind === "item" ? [row] : []));
}
