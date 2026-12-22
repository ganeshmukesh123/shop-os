import { formatQuantity, type IVariant } from "@shopos/core";
import { uiText } from "../../../../../../../shared/text/strings";
import { formatPetroleumClass } from "../../../../../shared/familyFields";
const PAINT = uiText.family.paint;
const TEXT = uiText.editFamily;
const yesNo = (value: boolean) => (value ? TEXT.yes : TEXT.no);
const orNone = (value: string | number | null) => (value === null ? TEXT.noValue : String(value));
function declaredQuantity(variant: IVariant) {
  if (variant.declaredQtyMilli === null) return TEXT.noValue;
  return (formatQuantity(variant.declaredQtyMilli) + " " + (variant.declaredUom ?? "")).trim();
}

export function paintRows(variants: readonly IVariant[], isPaint: boolean) {
  function row(label: string, read: (variant: IVariant) => string) {
    const values = new Set(variants.map(read));
    return { label, value: values.size === 1 ? [...values][0] : TEXT.varies };
  }
  const warranty = [
    row(PAINT.warranty, (variant) => orNone(variant.warrantyMonths)),
    row(PAINT.serialTracked, (variant) => yesNo(variant.isSerialTracked)),
  ];
  if (!isPaint) return warranty;
  return [
    row(PAINT.petroleumClass, (variant) => formatPetroleumClass(variant.petroleumClass)),
    row(PAINT.declaredQty, declaredQuantity),
    row(PAINT.tradeLabel, (variant) => orNone(variant.tradeLabel)),
    row(PAINT.sealedPackOnly, (variant) => yesNo(variant.sealedPackOnly)),
    ...warranty,
  ];
}
