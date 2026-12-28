import { formatPaiseNoSymbol, formatQuantity, type IGridCell, type IItem } from "@shopos/core";
import { fillText } from "../../../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../../../shared/text/strings";
import type { ICellStatus } from "./types";

/** "4 L" stock with its unit: "10 pcs". */
export const stockText = (cell: IGridCell, item: IItem) =>
  `${formatQuantity(cell.stockMilli)} ${item.unit}`;

/** The statuses a cell carries in words, not colour alone: Needs correction, Inactive. */
export function cellStatuses(cell: IGridCell): ICellStatus[] {
  const isBelowZero = cell.stockMilli < 0;
  return [
    ...(isBelowZero
      ? [{ word: uiText.familyRow.needsCorrectionWord, role: "warning" as const }]
      : []),
    ...(cell.isActive ? [] : [{ word: uiText.itemList.inactiveWord, role: "neutral" as const }]),
  ];
}

/** "APX1 4 L: 120.00, -2 pcs. Needs correction" for screen readers. */
export function cellLabel(cell: IGridCell, item: IItem, place: string): string {
  const label = fillText(uiText.familyRow.cellLabel, {
    item: place,
    price: formatPaiseNoSymbol(cell.pricePaise),
    stock: stockText(cell, item),
  });
  return [label, ...cellStatuses(cell).map((status) => status.word)].join(". ");
}
