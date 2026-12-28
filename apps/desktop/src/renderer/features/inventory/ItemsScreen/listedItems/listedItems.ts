import type { IItemListItemRow, IItem } from "@shopos/core";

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
