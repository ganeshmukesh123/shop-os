import { useEffect, useRef, useState } from "react";
import type { FamiliesSaveEditInput, IFamilyDetail } from "@shopos/core";
import { call } from "../../../../../shared/api/api";
import { uiText } from "../../../../../shared/text/strings";
import { buildSaveEditInput } from "../../editFamilyDraft";
import { refusalProblems } from "../../refusalProblems";
import type { IEditFamilyForm, IRowProblem } from "../../types";

interface IEditFamilySaveOptions {
  familyId: string;
  detail: IFamilyDetail | null;
  form: IEditFamilyForm | null;
  onSaved: () => void;
  reloadStock: () => Promise<void>;
  clearLoadError: () => void;
}

interface ISaveFeedback {
  problems: IRowProblem[];
  errorText: string | null;
}

const NO_FEEDBACK: ISaveFeedback = { problems: [], errorText: null };

async function sendSaveEdit(
  input: FamiliesSaveEditInput,
  onSaved: () => void,
  onRefused: (feedback: ISaveFeedback) => Promise<void>,
): Promise<boolean> {
  try {
    await call("families.saveEdit", input);
    onSaved();
    return true;
  } catch (caughtError) {
    await onRefused(refusalProblems(caughtError));
    return false;
  }
}

type ValidatedSave = { input: FamiliesSaveEditInput } | { input: null; feedback: ISaveFeedback };

function validateBeforeSave(
  form: IEditFamilyForm,
  detail: IFamilyDetail,
  hasUnpreviewedNewValues: boolean,
): ValidatedSave {
  if (hasUnpreviewedNewValues) {
    return {
      feedback: { problems: [], errorText: uiText.editFamily.showCombinationsFirst },
      input: null,
    };
  }
  const { problems, input } = buildSaveEditInput(form, detail);
  return input === null
    ? { feedback: { problems, errorText: uiText.editFamily.fixRows }, input: null }
    : { input };
}

/** Save the whole form with families.saveEdit, all or nothing (spec 021 FR-017). */
export function useEditFamilySave(options: IEditFamilySaveOptions) {
  const { familyId, detail, form, onSaved, reloadStock, clearLoadError } = options;
  const [feedback, setFeedback] = useState<ISaveFeedback>(NO_FEEDBACK);
  const [isBusy, setIsBusy] = useState(false);
  const isSavingRef = useRef(false);

  useEffect(() => setFeedback(NO_FEEDBACK), [familyId]);

  /** True once saved; un-previewed values or mistyped rows refuse and send nothing. */
  const save = async (hasUnpreviewedNewValues = false): Promise<boolean> => {
    if (detail === null || form === null || isSavingRef.current) return false;
    clearLoadError();
    const validated = validateBeforeSave(form, detail, hasUnpreviewedNewValues);
    if (validated.input === null) {
      setFeedback(validated.feedback);
      return false;
    }
    setFeedback(NO_FEEDBACK);
    isSavingRef.current = true;
    setIsBusy(true);
    try {
      return await sendSaveEdit(validated.input, onSaved, async (refused) => {
        setFeedback(refused);
        await reloadStock();
      });
    } finally {
      isSavingRef.current = false;
      setIsBusy(false);
    }
  };

  const setErrorText = (errorText: string | null) =>
    setFeedback((prev) => ({ ...prev, errorText }));
  const clearFeedback = () => {
    setFeedback(NO_FEEDBACK);
    clearLoadError();
  };
  return { ...feedback, setErrorText, clearFeedback, isBusy, save };
}
