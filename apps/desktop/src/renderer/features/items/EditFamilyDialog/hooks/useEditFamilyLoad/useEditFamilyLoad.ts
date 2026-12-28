import { useEffect, useRef, useState } from "react";
import type { IFamilyDetail } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { formFromDetail } from "../../editFamilyDraft";
import { withCurrentStock } from "../../editFamilyUpdates";
import type { IEditFamilyForm } from "../../types";

interface ILoadedFamily {
  detail: IFamilyDetail;
  form: IEditFamilyForm;
  initialForm: IEditFamilyForm;
}

/** Updates only stockMilli on baseline detail and forms so concurrent edits never become phantom diffs. */
const withLoadedStock = (current: ILoadedFamily, found: IFamilyDetail): ILoadedFamily => {
  const stockById = new Map(found.variants.map((variant) => [variant.id, variant.stockMilli]));
  return {
    detail: {
      ...current.detail,
      variants: current.detail.variants.map((variant) => ({
        ...variant,
        stockMilli: stockById.get(variant.id) ?? variant.stockMilli,
      })),
    },
    form: withCurrentStock(current.form, found),
    initialForm: withCurrentStock(current.initialForm, found),
  };
};

const openedFamily = (found: IFamilyDetail): ILoadedFamily => {
  const opened = formFromDetail(found);
  return { detail: found, form: opened, initialForm: opened };
};

/**
 * The family read with families.get each time the form opens, the form as typed, and the form as
 * it opened (to tell whether anything changed).
 */
export function useEditFamilyLoad(familyId: string) {
  const [loaded, setLoaded] = useState<ILoadedFamily | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    activeIdRef.current = familyId;
    setLoaded(null);
    setLoadError(null);
    call("families.get", { id: familyId })
      .then((found) => isCurrent && setLoaded(openedFamily(found)))
      .catch((caughtError: unknown) => isCurrent && setLoadError(messageOf(caughtError)));
    return () => {
      isCurrent = false;
      activeIdRef.current = null;
    };
  }, [familyId]);

  const updateForm = (change: (current: IEditFamilyForm) => IEditFamilyForm) =>
    setLoaded((current) => current && { ...current, form: change(current.form) });

  /** After a refused save: refresh stock only while keeping the opening diff baseline and typing. */
  const reloadStock = async () => {
    try {
      const found = await call("families.get", { id: familyId });
      if (activeIdRef.current !== familyId) return;
      setLoaded((current) => current && withLoadedStock(current, found));
      setLoadError(null);
    } catch (caughtError) {
      if (activeIdRef.current === familyId) setLoadError(messageOf(caughtError));
    }
  };

  return {
    detail: loaded?.detail ?? null,
    form: loaded?.form ?? null,
    initialForm: loaded?.initialForm ?? null,
    updateForm,
    loadError,
    clearLoadError: () => setLoadError(null),
    reloadStock,
  };
}
