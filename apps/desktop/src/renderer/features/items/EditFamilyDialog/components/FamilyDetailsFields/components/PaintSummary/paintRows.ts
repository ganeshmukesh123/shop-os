import { formatQuantity, type IVariant } from "@shopos/core";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";

const PAINT = uiText.family.paint;
const TEXT = uiText.editFamily;

const yesNo = (isTrue: boolean) => (isTrue ? TEXT.yes : TEXT.no);
const orNone = (value: string | number | null) => (value === null ? TEXT.noValue : String(value));

/**
 * The paint and safety fields as saved on the family's first item (each new item copies them),
 * as label and value: "Petroleum class: Class C".
 */
export function paintRows(variant: IVariant): { label: string; value: string }[] {
  const petroleumClass = variant.petroleumClass;
  const declaredQty = variant.declaredQtyMilli;
  return [
    {
      label: PAINT.petroleumClass,
      value:
        petroleumClass === null ? TEXT.noValue : fillText(PAINT.classLabel, { petroleumClass }),
    },
    {
      label: PAINT.declaredQty,
      value:
        declaredQty === null
          ? TEXT.noValue
          : `${formatQuantity(declaredQty)} ${variant.declaredUom ?? ""}`.trim(),
    },
    { label: PAINT.tradeLabel, value: orNone(variant.tradeLabel) },
    { label: PAINT.sealedPackOnly, value: yesNo(variant.sealedPackOnly) },
    { label: PAINT.warranty, value: orNone(variant.warrantyMonths) },
    { label: PAINT.serialTracked, value: yesNo(variant.isSerialTracked) },
  ];
}
