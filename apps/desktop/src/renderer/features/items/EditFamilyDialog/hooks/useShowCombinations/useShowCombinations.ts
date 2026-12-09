import { useState } from "react";
import type { IFamilyDetail } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { previewValuesOf } from "../../editFamilyDraft";
import { withCombinations } from "../../editFamilyUpdates";
import type { IEditFamilyForm } from "../../types";

interface IShowCombinationsOptions {
  detail: IFamilyDetail | null;
  form: IEditFamilyForm | null;
  setForm: (form: IEditFamilyForm) => void;
  setErrorText: (errorText: string | null) => void;
}

/** "Show combinations": the new values' combinations the family lacks, as new rows (FR-014). */
export function useShowCombinations(options: IShowCombinationsOptions) {
  const { detail, form, setForm, setErrorText } = options;
  const [isNoneNew, setIsNoneNew] = useState(false);

  const showCombinations = async () => {
    const isNotRead = detail === null || form === null;
    if (isNotRead) {
      return;
    }
    try {
      const axisKeys = detail.family.axisKeys;
      const axisValues = previewValuesOf(form, detail);
      const found = await call("families.previewVariants", { axisKeys, axisValues });
      const shown = withCombinations(form, found.combinations, detail);
      setForm(shown);
      setIsNoneNew(shown.newRows.length === 0);
      setErrorText(null);
    } catch (caughtError) {
      setErrorText(messageOf(caughtError));
    }
  };

  return { isNoneNew, showCombinations };
}
