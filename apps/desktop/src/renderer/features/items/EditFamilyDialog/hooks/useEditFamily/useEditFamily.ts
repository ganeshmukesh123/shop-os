import type { IFamilyEditSummary } from "@shopos/core";
import { isFormChanged, readForm, summaryOf } from "../../editFamilyDraft";
import {
  setItem,
  setNewRow,
  setNewValues,
  type ItemChange,
  type NewRowChange,
} from "../../editFamilyUpdates";
import type { IEditFamilyForm } from "../../types";
import { useEditFamilyLoad } from "../useEditFamilyLoad";
import { useEditFamilySave } from "../useEditFamilySave";
import { useShowCombinations } from "../useShowCombinations";

const NO_CHANGES: IFamilyEditSummary = {
  hasChanges: false,
  pricesChanged: 0,
  deactivated: 0,
  reactivated: 0,
  newItems: 0,
  otherChanges: 0,
};

const fieldSetters = (update: (change: (current: IEditFamilyForm) => IEditFamilyForm) => void) => ({
  setName: (name: string) => update((current) => ({ ...current, name })),
  setCategoryId: (categoryId: string) => update((current) => ({ ...current, categoryId })),
  setBrandId: (brandId: string) => update((current) => ({ ...current, brandId })),
  setItem: (variantId: string, change: ItemChange) =>
    update((current) => setItem(current, variantId, change)),
  setNewRow: (axisSignature: string, change: NewRowChange) =>
    update((current) => setNewRow(current, axisSignature, change)),
  setNewValues: (axisKey: string, valuesText: string) =>
    update((current) => setNewValues(current, axisKey, valuesText)),
});

/**
 * The Edit family form (spec 021 US4): reads the family each time it opens, holds what is typed,
 * counts the changes, and saves them together with families.saveEdit.
 */
export function useEditFamily(familyId: string, onSaved: () => void) {
  const loaded = useEditFamilyLoad(familyId);
  const { detail, form, initialForm } = loaded;
  const saving = useEditFamilySave({
    familyId,
    detail,
    form,
    onSaved,
    reloadStock: loaded.reloadStock,
    clearLoadError: loaded.clearLoadError,
  });
  const combinations = useShowCombinations({
    familyId,
    detail,
    form,
    updateForm: loaded.updateForm,
    onClearFeedback: saving.clearFeedback,
    onError: saving.setErrorText,
  });
  const isRead = detail !== null && form !== null && initialForm !== null;

  return {
    detail,
    form,
    isDirty: isRead && isFormChanged(initialForm, form),
    hasProblems: isRead && readForm(form, detail).problems.length > 0,
    hasUnpreviewedNewValues: combinations.hasUnpreviewedNewValues,
    summary: isRead ? summaryOf(form, detail) : NO_CHANGES,
    problems: saving.problems,
    errorText: saving.errorText ?? loaded.loadError,
    isBusy: saving.isBusy,
    isNoneNew: combinations.isNoneNew,
    showCombinations: combinations.showCombinations,
    save: () => saving.save(combinations.hasUnpreviewedNewValues),
    ...fieldSetters(loaded.updateForm),
  };
}

export type EditFamilyState = ReturnType<typeof useEditFamily>;
