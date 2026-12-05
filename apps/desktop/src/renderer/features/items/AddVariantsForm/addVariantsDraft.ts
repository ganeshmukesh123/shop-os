import type { FamiliesAddVariantsInput, IVariant, IVariantCombinationPreview } from "@shopos/core";
import type { IPreviewRow } from "../FamilyForm/useFamilyForm";
import { parseAxisValues, readRow, rowErrors } from "../FamilyForm/useFamilyForm/familyDraft";

/** Each attribute's values the family already has, once each: { size: "0.5 in, 1 in" }. */
export function existingValuesText(
  axisKeys: readonly string[],
  variants: readonly IVariant[],
): Record<string, string> {
  const valuesOf = (key: string) =>
    [...new Set(variants.map((variant) => variant.axes[key] ?? ""))].filter(
      (value) => value !== "",
    );
  return Object.fromEntries(axisKeys.map((key) => [key, valuesOf(key).join(", ")]));
}

/** The typed values as families.previewVariants takes them: { size: ["0.5 in", "2 in"] }. */
export function axisValuesOf(
  axisKeys: readonly string[],
  valuesText: Readonly<Record<string, string>>,
): Record<string, string[]> {
  return Object.fromEntries(axisKeys.map((key) => [key, parseAxisValues(valuesText[key] ?? "")]));
}

/** The previewed combinations the family does not have yet (spec 002 T100). */
export function newCombinations(
  combinations: readonly IVariantCombinationPreview[],
  variants: readonly IVariant[],
): IVariantCombinationPreview[] {
  const existing = new Set(variants.map((variant) => variant.axisSignature));
  return combinations.filter((combination) => !existing.has(combination.axisSignature));
}

/** A new variant takes the unit and paint fields of the family's first one (the same family). */
const copiedFields = (template: IVariant) => ({
  baseUom: template.baseUom,
  allowDecimal: template.allowDecimal,
  petroleumClass: template.petroleumClass,
  declaredQtyMilli: template.declaredQtyMilli,
  declaredUom: template.declaredUom,
  tradeLabel: template.tradeLabel,
  sealedPackOnly: template.sealedPackOnly,
  warrantyMonths: template.warrantyMonths,
  isSerialTracked: template.isSerialTracked,
});

/** The families.addVariants input for the ticked rows, or the reasons it cannot be sent yet. */
export function buildAddVariantsInput(
  familyId: string,
  variants: readonly IVariant[],
  rows: readonly IPreviewRow[],
): { errors: string[]; input: FamiliesAddVariantsInput | null } {
  const template = variants[0];
  const readRows = rows
    .filter((row) => row.isChosen)
    .map((row) => readRow(row, template?.allowDecimal ?? false));
  const errors = rowErrors(readRows);
  if (errors.length > 0 || !template) return { errors, input: null };
  const newVariants = readRows.map(({ row, pricePaise, openingQtyMilli, hsnCode }) => ({
    axes: row.axes,
    ...copiedFields(template),
    sellingPricePaise: pricePaise!,
    openingQtyMilli: openingQtyMilli!,
    hsnCode,
  }));
  return { errors: [], input: { familyId, variants: newVariants } };
}
