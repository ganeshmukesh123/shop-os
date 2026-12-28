import {
  FAMILY_NAME_MAX_LENGTH,
  HSN_PATTERN,
  describeEditSummary,
  diffFamilyEdit,
  paiseToInput,
  parseRupees,
  unitLockReason,
  type FamiliesSaveEditInput,
  type IFamilyDetail,
  type IFamilyEditDiff,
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
    items: detail.variants.filter((variant) => variant.mergedIntoId === null).map(toItemRow),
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

function readNameProblems(trimmedName: string): IRowProblem[] {
  if (trimmedName.length === 0) {
    return [{ rowKey: "family", field: "name", message: ROW_ERRORS.nameRequired }];
  }
  if (trimmedName.length > FAMILY_NAME_MAX_LENGTH) {
    return [{ rowKey: "family", field: "name", message: ROW_ERRORS.nameTooLong }];
  }
  return [];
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
  const trimmedName = form.name.trim();
  const readItems = form.items.map(readItem);
  const allowsDecimal = detail.variants[0]?.allowDecimal ?? false;
  const newRows = readNewRows(form.newRows, allowsDecimal);
  const draft: IFamilyEditDraft = {
    family: {
      name: trimmedName,
      categoryId: form.categoryId || null,
      brandId: form.brandId || null,
      spec: detail.family.spec,
    },
    items: readItems.map((readOne) => readOne.draftItem),
    newItems: newRows.newItems,
  };
  const problems = [
    ...readNameProblems(trimmedName),
    ...readItems.flatMap((readOne) => readOne.problems),
    ...newRows.problems,
  ];
  return { draft, problems };
}

/** The counts under the form: "1 price changed · 1 deactivated · 2 new". */
export function summaryOf(form: IEditFamilyForm, detail: IFamilyDetail): IFamilyEditSummary {
  return describeEditSummary(diffFamilyEdit(savedStateOf(detail), readForm(form, detail).draft));
}

const editedParts = (form: IEditFamilyForm) =>
  JSON.stringify([
    form.name.trim(),
    form.categoryId,
    form.brandId,
    form.items.map((item) => [
      parseRupees(item.priceText) ?? item.priceText,
      item.hsnText.trim(),
      item.isActive,
    ]),
    Object.fromEntries(
      Object.entries(form.newValuesText).map(([key, value]) => [key, value.trim()]),
    ),
    form.newRows.map((row) => [
      row.axisSignature,
      parseRupees(row.priceText) ?? row.priceText,
      row.openingText.trim(),
      row.hsnText.trim(),
    ]),
  ]);

/** Whether any parsed value or typed text changed since open; reloaded stock does not count (FR-020). */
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

function buildItemChanges(draft: IFamilyEditDraft, diff: IFamilyEditDiff) {
  const priceById = new Map(diff.priceChanges.map((change) => [change.variantId, change.nowPaise]));
  const hsnById = new Map(diff.hsnChanges.map((change) => [change.variantId, change.hsnCode]));
  const activeById = new Map([
    ...diff.deactivated.map((id) => [id, false] as const),
    ...diff.reactivated.map((id) => [id, true] as const),
  ]);
  return draft.items
    .map((item) => item.variantId)
    .filter((id) => priceById.has(id) || hsnById.has(id) || activeById.has(id))
    .map((variantId) => ({
      variantId,
      ...(priceById.has(variantId) ? { pricePaise: priceById.get(variantId) } : {}),
      ...(hsnById.has(variantId) ? { hsnCode: hsnById.get(variantId) } : {}),
      ...(activeById.has(variantId) ? { isActive: activeById.get(variantId) } : {}),
    }));
}

/**
 * Guarded families.saveEdit builder: returns `{ problems, input: null }` when any field is invalid
 * so placeholder zeros can never be sent over IPC.
 */
export function buildSaveEditInput(
  form: IEditFamilyForm,
  detail: IFamilyDetail,
): { problems: IRowProblem[]; input: FamiliesSaveEditInput | null } {
  const { draft, problems } = readForm(form, detail);
  if (problems.length > 0) {
    return { problems, input: null };
  }
  const diff = diffFamilyEdit(savedStateOf(detail), draft);
  return {
    problems: [],
    input: {
      familyId: detail.family.id,
      family: diff.familyChanges,
      itemChanges: buildItemChanges(draft, diff),
      newItems: diff.newItems,
    },
  };
}

/**
 * Why kind and unit cannot change (research D5, O4). families.get carries no bill count, so stock
 * on any item stands for "in use".
 */
export function lockReasonOf(detail: IFamilyDetail): string {
  const hasStock = detail.variants.some((variant) => variant.stockMilli !== 0);
  const reason = unitLockReason({ hasStock, hasBills: false });
  const unit = familyUnitOf(detail);
  return fillText(uiText.editFamily.lockReason[reason], { unit });
}

export function familyUnitOf(detail: IFamilyDetail): string {
  const units = new Set(detail.variants.map((variant) => variant.baseUom));
  if (units.size > 1) return uiText.editFamily.mixedUnits;
  return [...units][0] ?? uiText.editFamily.noValue;
}

export function hasPriceChange(priceText: string, wasPaise: number): boolean {
  const parsed = parseRupees(priceText);
  return parsed !== null && parsed !== wasPaise;
}
