import { describeFamilyRow, formatPaiseNoSymbol, formatQuantity } from "@shopos/core";
import type { IItemListFamilyRow } from "@shopos/core";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";

const text = uiText.familyRow;
const separator = uiText.itemList.detailSeparator;

/** An attribute without words of its own is shown by its key ("finish"). */
const wordsFor = (axisKey: string) => text.axisWords[axisKey] ?? { one: axisKey, many: axisKey };

/** "Family · 3 base paints × 2 sizes · 6 items", then " · 1 needs correction" when any. */
export function familyDetailText(row: IItemListFamilyRow): string {
  const axes = row.axes.map((axis) => ({ label: wordsFor(axis.key), valueCount: axis.valueCount }));
  const { axesText, itemCount } = describeFamilyRow(axes, row.itemCount);
  const hasCorrections = row.needsCorrectionCount > 0;
  const parts = [
    text.familyWord,
    axesText,
    fillText(text.itemCount, { count: String(itemCount) }),
    ...(hasCorrections
      ? [fillText(text.needsCorrection, { count: String(row.needsCorrectionCount) })]
      : []),
  ];
  return parts.join(separator);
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
  const hasOneUnit = row.stockMilli !== null && row.unit !== null;
  return hasOneUnit ? `${formatQuantity(row.stockMilli ?? 0)} ${row.unit}` : text.mixedUnits;
}
