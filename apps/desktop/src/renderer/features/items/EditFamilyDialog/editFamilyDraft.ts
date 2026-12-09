import {
  describeEditSummary,
  diffFamilyEdit,
  paiseToInput,
  parseRupees,
  unitLockReason,
  type FamiliesSaveEditInput,
  type IFamilyDetail,
  type IFamilyEditDraft,
  type IFamilyEditState,
  type IFamilyEditSummary,
  type IVariant,
} from "@shopos/core";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { axisValuesOf, existingValuesText } from "../AddVariantsForm/addVariantsDraft";
import { readNewRows } from "./readNewRows";
import type { IEditFamilyForm, IEditItemRow, IRowProblem } from "./types";
import { HSN_PATTERN } from "../FamilyForm/useFamilyForm/familyDraft";

const ROW_ERRORS = uiText.editFamily.rowErrors;

const toItemRow = (variant: IVariant): IEditItemRow => ({
  variantId: variant.id,
  displayName: variant.displayName,
  wasPaise: variant.sellingPricePaise,
  priceText: paiseToInput(variant.sellingPricePaise),
  hsnText: variant.hsnCode ?? "",
  isActive: variant.isActive,
  wasActive: variant.isActive,
  stockMilli: variant.stockMilli,
  unit: variant.baseUom,
});

/** The form as the family was read: nothing typed yet. */
export function formFromDetail(detail: IFamilyDetail): IEditFamilyForm {
  return {
    name: detail.family.name,
    categoryId: detail.family.categoryId ?? "",
    brandId: detail.family.brandId ?? "",
    items: detail.variants.map(toItemRow),
    newValuesText: Object.fromEntries(detail.family.axisKeys.map((key) => [key, ""])),
    newRows: [],
  };
}

/** The family as saved, in core's terms (the same shape the service diffs against). */
export function savedStateOf(detail: IFamilyDetail): IFamilyEditState {
  const { family, variants } = detail;
  return {
    family: {
      name: family.name,
      categoryId: family.categoryId,
      brandId: family.brandId,
      spec: family.spec,
    },
    items: variants.map((variant) => ({
      variantId: variant.id,
      pricePaise: variant.sellingPricePaise,
      hsnCode: variant.hsnCode,
      isActive: variant.isActive,
    })),
  };
}

/** One existing item read from its text; a mistyped price counts as the saved one until fixed. */
function readItem(item: IEditItemRow) {
  const pricePaise = parseRupees(item.priceText);
  const hsnCode = item.hsnText.trim() || null;
  const isHsnWrong = hsnCode !== null && HSN_PATTERN.test(hsnCode) === false;
  const problems: IRowProblem[] = [
    ...(pricePaise === null ? [{ field: "pricePaise", message: ROW_ERRORS.priceInvalid }] : []),
    ...(isHsnWrong ? [{ field: "hsnCode", message: ROW_ERRORS.hsnInvalid }] : []),
  ].map((problem) => ({ rowKey: item.variantId, ...problem }));
  const draftItem = {
    variantId: item.variantId,
    pricePaise: pricePaise ?? item.wasPaise,
    hsnCode,
    isActive: item.isActive,
  };
  return { draftItem, problems };
}

/** The draft core diffs, and each row's problem in the order the rows are shown. */
export function readForm(form: IEditFamilyForm, detail: IFamilyDetail) {
  const readItems = form.items.map(readItem);
  const allowsDecimal = detail.variants[0]?.allowDecimal ?? false;
  const newRows = readNewRows(form.newRows, allowsDecimal);
  const draft: IFamilyEditDraft = {
    family: {
      name: form.name.trim(),
      categoryId: form.categoryId || null,
      brandId: form.brandId || null,
      spec: detail.family.spec,
    },
    items: readItems.map((readOne) => readOne.draftItem),
    newItems: newRows.newItems,
  };
  const problems = [...readItems.flatMap((readOne) => readOne.problems), ...newRows.problems];
  return { draft, problems };
}

/** The counts under the form: "1 price changed · 1 deactivated · 2 new". */
export function summaryOf(form: IEditFamilyForm, detail: IFamilyDetail): IFamilyEditSummary {
  return describeEditSummary(diffFamilyEdit(savedStateOf(detail), readForm(form, detail).draft));
}

const editedParts = (form: IEditFamilyForm) =>
  JSON.stringify([
    form.name,
    form.categoryId,
    form.brandId,
    form.items.map((item) => [item.priceText, item.hsnText, item.isActive]),
    form.newValuesText,
    form.newRows,
  ]);

/** Whether anything was typed since the form opened; stock read again does not count (FR-020). */
export const isFormChanged = (initial: IEditFamilyForm, form: IEditFamilyForm): boolean =>
  editedParts(initial) !== editedParts(form);

/** Every value, saved and typed, as families.previewVariants takes them. */
export function previewValuesOf(
  form: IEditFamilyForm,
  detail: IFamilyDetail,
): Record<string, string[]> {
  const { axisKeys } = detail.family;
  const savedText = existingValuesText(axisKeys, detail.variants);
  const allText = Object.fromEntries(
    axisKeys.map((key) => [key, `${savedText[key] ?? ""}, ${form.newValuesText[key] ?? ""}`]),
  );
  return axisValuesOf(axisKeys, allText);
}

/** The values the new items add per attribute, for the command's newValues. */
function newValuesOf(detail: IFamilyDetail, draft: IFamilyEditDraft): Record<string, string[]> {
  const valuesFor = (key: string) => {
    const saved = new Set(detail.variants.map((variant) => variant.axes[key]));
    const typed = draft.newItems.map((newItem) => newItem.axes[key] ?? "");
    return [...new Set(typed)].filter((value) => value !== "" && saved.has(value) === false);
  };
  return Object.fromEntries(
    detail.family.axisKeys
      .map((key) => [key, valuesFor(key)] as const)
      .filter(([, values]) => values.length > 0),
  );
}

/** The families.saveEdit input: only the details and items that differ from the saved family. */
export function buildSaveEditInput(
  detail: IFamilyDetail,
  draft: IFamilyEditDraft,
): FamiliesSaveEditInput {
  const diff = diffFamilyEdit(savedStateOf(detail), draft);
  const priceById = new Map(diff.priceChanges.map((change) => [change.variantId, change.nowPaise]));
  const hsnById = new Map(diff.hsnChanges.map((change) => [change.variantId, change.hsnCode]));
  const activeById = new Map([
    ...diff.deactivated.map((id) => [id, false] as const),
    ...diff.reactivated.map((id) => [id, true] as const),
  ]);
  const changedIds = draft.items
    .map((item) => item.variantId)
    .filter((id) => priceById.has(id) || hsnById.has(id) || activeById.has(id));
  const itemChanges = changedIds.map((variantId) => ({
    variantId,
    ...(priceById.has(variantId) ? { pricePaise: priceById.get(variantId) } : {}),
    ...(hsnById.has(variantId) ? { hsnCode: hsnById.get(variantId) } : {}),
    ...(activeById.has(variantId) ? { isActive: activeById.get(variantId) } : {}),
  }));
  return {
    familyId: detail.family.id,
    family: diff.familyChanges,
    itemChanges,
    newValues: newValuesOf(detail, draft),
    newItems: diff.newItems,
  };
}

/**
 * Why kind and unit cannot change (research D5). families.get carries no bill count, so stock on
 * any item stands for "in use".
 */
export function lockReasonOf(detail: IFamilyDetail): string {
  const hasStock = detail.variants.some((variant) => variant.stockMilli !== 0);
  const reason = unitLockReason({ hasStock, hasBills: false });
  const unit = detail.variants[0]?.baseUom ?? "";
  return fillText(uiText.editFamily.lockReason[reason], { unit });
}
