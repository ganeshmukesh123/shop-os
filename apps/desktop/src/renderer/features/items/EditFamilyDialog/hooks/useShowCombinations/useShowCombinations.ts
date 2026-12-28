import { useEffect, useState } from "react";
import type { IFamilyDetail } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { newCombinations } from "../../../AddVariantsForm/addVariantsDraft";
import { previewValuesOf } from "../../editFamilyDraft";
import { pendingNewValuesKey, withCombinations } from "../../editFamilyUpdates";
import type { IEditFamilyForm } from "../../types";

interface IShowCombinationsOptions {
  familyId: string;
  detail: IFamilyDetail | null;
  form: IEditFamilyForm | null;
  updateForm: (change: (current: IEditFamilyForm) => IEditFamilyForm) => void;
  onClearFeedback: () => void;
  onError: (errorText: string) => void;
}

/** "Show combinations": the new values' combinations the family lacks, as new rows (FR-014). */
export function useShowCombinations(options: IShowCombinationsOptions) {
  const { familyId, detail, form, updateForm, onClearFeedback, onError } = options;
  const [isNoneNew, setIsNoneNew] = useState(false);
  const [previewedKey, setPreviewedKey] = useState("");

  useEffect(() => {
    setIsNoneNew(false);
    setPreviewedKey("");
  }, [familyId]);

  const currentKey = detail !== null && form !== null ? pendingNewValuesKey(form, detail) : "";
  const hasUnpreviewedNewValues = currentKey !== "" && currentKey !== previewedKey;

  const showCombinations = async () => {
    if (detail === null || form === null) {
      return;
    }
    const requestedKey = pendingNewValuesKey(form, detail);
    try {
      const axisKeys = detail.family.axisKeys;
      const axisValues = previewValuesOf(form, detail);
      const found = await call("families.previewVariants", { axisKeys, axisValues });
      const fresh = newCombinations(found.combinations, detail.variants);
      updateForm((current) => withCombinations(current, found.combinations, detail));
      setPreviewedKey(requestedKey);
      setIsNoneNew(fresh.length === 0);
      onClearFeedback();
    } catch (caughtError) {
      onError(messageOf(caughtError));
    }
  };

  return { isNoneNew, hasUnpreviewedNewValues, showCombinations };
}
