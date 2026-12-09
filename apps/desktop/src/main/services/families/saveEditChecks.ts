import {
  CoreError,
  buildAxisSignature,
  isValidQuantity,
  type ParsedFamiliesSaveEditInput,
  type IVariant,
} from "@shopos/core";

type NewEditItem = ParsedFamiliesSaveEditInput["newItems"][number];

/** A refusal about one row of the form: its key (item id or combination) and its field. */
const rowRefusal = (
  code: "DUPLICATE_SIGNATURE" | "INVALID_QUANTITY" | "MERGED",
  message: string,
  rowKey: string,
  field: string,
) => new CoreError(code, message, { rowKey, field });

/**
 * The new items' own checks, before anything is written (spec 021 research D4): a combination the
 * family has or that is listed twice, and part of a piece as opening stock on a whole-number unit.
 */
export function checkNewItems(
  variants: readonly IVariant[],
  newItems: readonly NewEditItem[],
  allowsDecimal: boolean,
): void {
  const takenSignatures = new Set(variants.map((variant) => variant.axisSignature));
  newItems.forEach((newItem) => {
    const signature = buildAxisSignature(newItem.axes);
    const isTaken = takenSignatures.has(signature);
    if (isTaken) {
      throw rowRefusal(
        "DUPLICATE_SIGNATURE",
        "The family already has these values",
        signature,
        "axes",
      );
    }
    takenSignatures.add(signature);
    const isWholeEnough = isValidQuantity(newItem.openingQtyMilli ?? 0, allowsDecimal);
    if (isWholeEnough === false) {
      throw rowRefusal(
        "INVALID_QUANTITY",
        "This unit takes whole numbers only",
        signature,
        "openingQtyMilli",
      );
    }
  });
}

/** A merged-away item stays inactive: only reversing the merge brings it back (spec 002 D6). */
export function checkReactivations(
  variants: readonly IVariant[],
  reactivatedIds: readonly string[],
): void {
  const mergedItem = variants.find(
    (variant) => reactivatedIds.includes(variant.id) && variant.mergedIntoId !== null,
  );
  if (mergedItem) {
    throw rowRefusal(
      "MERGED",
      "This item was merged into another; reverse the merge instead",
      mergedItem.id,
      "isActive",
    );
  }
}
