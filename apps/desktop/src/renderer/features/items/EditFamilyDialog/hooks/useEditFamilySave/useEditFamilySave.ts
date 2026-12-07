import { useState } from "react";
import type { IFamilyDetail } from "@shopos/core";
import { call } from "../../../../../shared/api/api";
import { uiText } from "../../../../../shared/text/strings";
import { buildSaveEditInput, readForm } from "../../editFamilyDraft";
import { refusalProblems } from "../../refusalProblems";
import type { IEditFamilyForm, IRowProblem } from "../../types";

interface IEditFamilySaveOptions {
  detail: IFamilyDetail | null;
  form: IEditFamilyForm | null;
  onSaved: () => void;
  reloadStock: () => Promise<void>;
}

/** Save the whole form with families.saveEdit, all or nothing (spec 021 FR-017). */
export function useEditFamilySave({ detail, form, onSaved, reloadStock }: IEditFamilySaveOptions) {
  const [problems, setProblems] = useState<IRowProblem[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const send = async (input: ReturnType<typeof buildSaveEditInput>) => {
    setIsBusy(true);
    try {
      await call("families.saveEdit", input);
      onSaved();
      return true;
    } catch (caughtError) {
      const refused = refusalProblems(caughtError);
      setProblems(refused.problems);
      setErrorText(refused.errorText);
      await reloadStock();
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  /** True once saved; a mistyped row is named and nothing is sent. */
  const save = async (): Promise<boolean> => {
    const isNotRead = detail === null || form === null;
    if (isNotRead) {
      return false;
    }
    const read = readForm(form, detail);
    const hasProblems = read.problems.length > 0;
    setProblems(read.problems);
    setErrorText(hasProblems ? uiText.editFamily.fixRows : null);
    return hasProblems ? false : send(buildSaveEditInput(detail, read.draft));
  };

  return { problems, errorText, setErrorText, isBusy, save };
}
