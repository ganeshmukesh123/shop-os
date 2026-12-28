import { useEffect, useState } from "react";
import type { IVariant } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { previewRowIssues } from "../../../FamilyForm/useFamilyForm";
import { usePreviewRows } from "../../../FamilyForm/useFamilyForm/usePreviewRows";
import { axisValuesOf, existingValuesText, newCombinations } from "../../addVariantsDraft";
import { useAddVariantsSave } from "../useAddVariantsSave";
import { useFamilyDetail } from "../useFamilyDetail";

/**
 * Add variants to a family (spec 002 T100): its values prefilled, Preview shows only the
 * combinations it does not have, Save sends the ticked ones with families.addVariants.
 */
export function useAddVariants(familyId: string, onSaved: (variants: IVariant[]) => void) {
  const [errors, setErrors] = useState<string[]>([]);
  const [valuesText, setValuesText] = useState<Record<string, string>>({});
  const [isNoneNew, setIsNoneNew] = useState(false);
  const detail = useFamilyDetail(familyId, (message) => setErrors([message]));
  const table = usePreviewRows();
  const axisKeys = detail?.family.axisKeys ?? [];
  const variants = detail?.variants ?? [];
  const saving = useAddVariantsSave({ familyId, variants, rows: table.rows, setErrors, onSaved });

  // Prefill the values the family has once it is read
  useEffect(() => {
    if (detail) setValuesText(existingValuesText(detail.family.axisKeys, detail.variants));
  }, [detail]);

  const preview = async () => {
    setIsNoneNew(false);
    try {
      const axisValues = axisValuesOf(axisKeys, valuesText);
      const found = await call("families.previewVariants", { axisKeys, axisValues });
      const shown = newCombinations(found.combinations, variants);
      table.showCombinations(shown);
      setIsNoneNew(shown.length === 0);
      setErrors([]);
    } catch (caughtError) {
      table.clearRows();
      setErrors([messageOf(caughtError)]);
    }
  };

  const setValues = (key: string, text: string) =>
    setValuesText((current) => ({ ...current, [key]: text }));

  const rowIssues = previewRowIssues(table.rows, variants[0]?.allowDecimal ?? false, errors);

  return {
    ...table,
    detail,
    axisKeys,
    valuesText,
    setValues,
    isNoneNew,
    errors,
    rowIssues,
    preview,
    ...saving,
  };
}
