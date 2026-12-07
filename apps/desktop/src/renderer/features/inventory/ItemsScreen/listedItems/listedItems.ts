import type { IItemListRow, IItem } from "@shopos/core";

/** The item rows of a page as the `Item` the row actions and dialogs take; family rows are not items. */
export function listedItems(rows: readonly IItemListRow[]): IItem[] {
  return rows.flatMap((row) =>
    row.kind === "item"
      ? [
          {
            id: row.id,
            name: row.name,
            unit: row.unit,
            allowsDecimal: row.allowsDecimal,
            pricePaise: row.pricePaise,
            stockMilli: row.stockMilli,
            active: row.isActive,
            needsCorrection: row.needsCorrection,
            familyId: row.familyId,
          },
        ]
      : [],
  );
}
