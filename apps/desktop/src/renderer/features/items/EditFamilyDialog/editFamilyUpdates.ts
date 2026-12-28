import type { IFamilyDetail, IVariantCombinationPreview } from "@shopos/core";
import { newCombinations } from "../AddVariantsForm/addVariantsDraft";
import type { IEditFamilyForm, IEditItemRow, IEditNewRow } from "./types";

export type ItemChange = Partial<Pick<IEditItemRow, "priceText" | "hsnText" | "isActive">>;
export type NewRowChange = Partial<Pick<IEditNewRow, "priceText" | "openingText" | "hsnText">>;

/** One item's price, HSN or tick changed; the other items stay as they are. */
export const setItem = (
  form: IEditFamilyForm,
  variantId: string,
  change: ItemChange,
): IEditFamilyForm => ({
  ...form,
  items: form.items.map((item) => (item.variantId === variantId ? { ...item, ...change } : item)),
});

/** One new combination's price, opening stock or HSN changed. */
export const setNewRow = (
  form: IEditFamilyForm,
  axisSignature: string,
  change: NewRowChange,
): IEditFamilyForm => ({
  ...form,
  newRows: form.newRows.map((row) =>
    row.axisSignature === axisSignature ? { ...row, ...change } : row,
  ),
});

/** The values typed to add to one attribute: "10 L, 20 L". */
export const setNewValues = (
  form: IEditFamilyForm,
  axisKey: string,
  valuesText: string,
): IEditFamilyForm => ({
  ...form,
  newValuesText: { ...form.newValuesText, [axisKey]: valuesText },
});

/**
 * The combinations the family does not have yet, as new rows (add-only, FR-014). A row shown
 * before keeps what was typed in it.
 */
export function withCombinations(
  form: IEditFamilyForm,
  combinations: readonly IVariantCombinationPreview[],
  detail: IFamilyDetail,
): IEditFamilyForm {
  const typedBySignature = new Map(form.newRows.map((row) => [row.axisSignature, row]));
  const newRows = newCombinations(combinations, detail.variants).map(
    (combination) =>
      typedBySignature.get(combination.axisSignature) ?? {
        ...combination,
        priceText: "",
        openingText: "",
        hsnText: "",
      },
  );
  return { ...form, newRows };
}

/**
 * Refreshes read-only stock after a refused save without touching typed fields (spec edge case).
 * Contract for callers (useEditFamily): keep the opening `detail` as the diff baseline for
 * `summaryOf`/`buildSaveEditInput` so untouched rows never overwrite concurrent price/HSN edits;
 * pass the reloaded `detail` only to `withCombinations` if filtering newly created variants.
 */
export function withCurrentStock(form: IEditFamilyForm, detail: IFamilyDetail): IEditFamilyForm {
  const stockById = new Map(detail.variants.map((variant) => [variant.id, variant.stockMilli]));
  return {
    ...form,
    items: form.items.map((item) => ({
      ...item,
      stockMilli: stockById.get(item.variantId) ?? item.stockMilli,
    })),
  };
}
