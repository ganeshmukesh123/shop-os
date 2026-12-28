import {
  CoreError,
  MAX_COMBINATIONS,
  buildAxisSignature,
  isValidQuantity,
  type ErrorCode,
  type IFamily,
  type IVariant,
  type ParsedFamiliesSaveEditInput,
} from "@shopos/core";

type NewEditItem = ParsedFamiliesSaveEditInput["newItems"][number];

const rowRefusal = (code: ErrorCode, message: string, rowKey: string, field: string) =>
  new CoreError(code, message, { rowKey, field });

function checkedSignature(family: IFamily, axes: Record<string, string>, rowIndex: number): string {
  const itemKeys = new Set(Object.keys(axes));
  const hasSameKeys =
    itemKeys.size === family.axisKeys.length && family.axisKeys.every((key) => itemKeys.has(key));
  if (hasSameKeys === false) {
    const msg = `A variant needs a value for each of: ${family.axisKeys.join(", ")}`;
    throw rowRefusal("INVALID_FIELD", msg, `newItems.${rowIndex}`, "axes");
  }
  try {
    return buildAxisSignature(axes);
  } catch (caughtError) {
    throw rowRefusal(
      "INVALID_FIELD",
      (caughtError as Error).message,
      `newItems.${rowIndex}`,
      "axes",
    );
  }
}

function checkPaintFields(family: IFamily, newItem: NewEditItem, signature: string): void {
  const isPaint = family.kind !== "general";
  if (isPaint && (newItem.declaredQtyMilli === undefined || newItem.declaredUom === undefined)) {
    const msg = "Paint items need the declared quantity and its unit";
    throw rowRefusal("MISSING_PAINT_FIELDS", msg, signature, "declaredQtyMilli");
  }
}

/**
 * The new items' own checks, before anything is written (spec 021 research D4): combination cap,
 * exact axis keys, duplicate combinations, whole-number opening stock, and paint declared quantity.
 */
export function checkNewItems(
  family: IFamily,
  variants: readonly IVariant[],
  newItems: readonly NewEditItem[],
  allowsDecimal: boolean,
): void {
  if (newItems.length > MAX_COMBINATIONS) {
    const msg = `That is ${newItems.length} variants; one step makes at most ${MAX_COMBINATIONS}`;
    throw new CoreError("TOO_MANY_COMBINATIONS", msg, { field: "newItems" });
  }
  const takenSignatures = new Set(variants.map((variant) => variant.axisSignature));
  newItems.forEach((newItem, rowIndex) => {
    const signature = checkedSignature(family, newItem.axes, rowIndex);
    if (takenSignatures.has(signature)) {
      throw rowRefusal(
        "DUPLICATE_SIGNATURE",
        "The family already has these values",
        signature,
        "axes",
      );
    }
    takenSignatures.add(signature);
    if (isValidQuantity(newItem.openingQtyMilli ?? 0, allowsDecimal) === false) {
      throw rowRefusal(
        "INVALID_QUANTITY",
        "This unit takes whole numbers only",
        signature,
        "openingQtyMilli",
      );
    }
    checkPaintFields(family, newItem, signature);
  });
}

/** A merged-away item stays inactive: only reversing the merge brings it back (spec 002 D6). */
export function checkMergedItems(
  variants: readonly IVariant[],
  changes: ParsedFamiliesSaveEditInput["itemChanges"],
): void {
  const mergedIds = new Set(
    variants.filter((variant) => variant.mergedIntoId !== null).map((variant) => variant.id),
  );
  const change = changes.find((item) => mergedIds.has(item.variantId));
  if (!change) return;
  const field = change.isActive !== undefined ? "isActive" : mergedValueField(change);
  throw rowRefusal(
    "MERGED",
    "This item was merged into another. Reverse the merge before editing it.",
    change.variantId,
    field,
  );
}

function mergedValueField(change: ParsedFamiliesSaveEditInput["itemChanges"][number]) {
  return change.pricePaise !== undefined ? "pricePaise" : "hsnCode";
}
