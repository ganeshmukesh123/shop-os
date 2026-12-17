import {
  describeFamilyRow,
  formatPaiseNoSymbol,
  formatQuantity,
  type AxisKey,
  type IItemListFamilyRow,
  type IWordForms,
} from "@shopos/core";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";

const text = uiText.familyRow;
const separator = uiText.itemList.detailSeparator;

const wordsFor = (axisKey: string): IWordForms => text.axisWords[axisKey as AxisKey];

/** "Family · 3 base paints × 2 sizes · 6 items". */
export function familyDetailText(row: IItemListFamilyRow): string {
  const axes = row.axes.map((axis) => ({ label: wordsFor(axis.key), valueCount: axis.valueCount }));
  const axesText = describeFamilyRow(axes);
  return [
    text.familyWord,
    axesText,
    fillText(text.itemCount, { count: String(row.itemCount) }),
  ].join(separator);
}

/** "1 needs correction" or "2 need correction", or null when every item's stock is zero or above. */
export function familyCorrectionText(row: IItemListFamilyRow): string | null {
  const count = row.needsCorrectionCount;
  const hasCorrections = count > 0;
  const word = count === 1 ? text.needsCorrection.one : text.needsCorrection.many;
  return hasCorrections ? `${count} ${word}` : null;
}

/** "320.00 – 1,420.00", or one price when every item costs the same. */
export function familyPriceText(row: IItemListFamilyRow): string {
  const isOnePrice = row.minPricePaise === row.maxPricePaise;
  return isOnePrice
    ? formatPaiseNoSymbol(row.minPricePaise)
    : fillText(text.priceRange, {
        min: formatPaiseNoSymbol(row.minPricePaise),
        max: formatPaiseNoSymbol(row.maxPricePaise),
      });
}

/** "30 pcs", or "mixed units" when the items do not share one unit (research D9). */
export function familyStockText(row: IItemListFamilyRow): string {
  const { stockMilli, unit } = row;
  const hasOneUnit = stockMilli !== null && unit !== null;
  return hasOneUnit ? `${formatQuantity(stockMilli)} ${unit}` : text.mixedUnits;
}
