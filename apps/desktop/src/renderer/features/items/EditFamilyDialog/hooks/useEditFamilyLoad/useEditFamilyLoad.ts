import { useEffect, useState } from "react";
import type { IFamilyDetail } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { formFromDetail } from "../../editFamilyDraft";
import { withCurrentStock } from "../../editFamilyUpdates";
import type { IEditFamilyForm } from "../../types";

/**
 * The family read with families.get each time the form opens, the form as typed, and the form as
 * it opened (to tell whether anything changed).
 */
export function useEditFamilyLoad(familyId: string) {
  const [detail, setDetail] = useState<IFamilyDetail | null>(null);
  const [form, setForm] = useState<IEditFamilyForm | null>(null);
  const [initialForm, setInitialForm] = useState<IEditFamilyForm | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Read once per opening, so the prices and stock shown are current
  useEffect(() => {
    let isCurrent = true;
    call("families.get", { id: familyId })
      .then((found) => {
        if (isCurrent) {
          const opened = formFromDetail(found);
          setDetail(found);
          setForm(opened);
          setInitialForm(opened);
        }
      })
      .catch((caughtError: unknown) => isCurrent && setLoadError(messageOf(caughtError)));
    return () => {
      isCurrent = false;
    };
  }, [familyId]);

  /** After a refused save: the stock as it is now (someone may have sold), the typing kept. */
  const reloadStock = async () => {
    try {
      const found = await call("families.get", { id: familyId });
      setDetail(found);
      setForm((current) => current && withCurrentStock(current, found));
      setInitialForm((current) => current && withCurrentStock(current, found));
    } catch (caughtError) {
      setLoadError(messageOf(caughtError));
    }
  };

  return { detail, form, setForm, initialForm, loadError, reloadStock };
}
