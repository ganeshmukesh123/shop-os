import { useState } from "react";
import type { IVariant } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import type { IPreviewRow } from "../../../FamilyForm/useFamilyForm";
import { buildAddVariantsInput } from "../../addVariantsDraft";

interface IAddVariantsSaveOptions {
  familyId: string;
  variants: readonly IVariant[];
  rows: readonly IPreviewRow[];
  setErrors: (errors: string[]) => void;
  onSaved: (variants: IVariant[]) => void;
}

/** Send the ticked new combinations with families.addVariants (spec 002 T100). */
export function useAddVariantsSave(options: IAddVariantsSaveOptions) {
  const { familyId, variants, rows, setErrors, onSaved } = options;
  const [isBusy, setIsBusy] = useState(false);

  const save = async () => {
    const draft = buildAddVariantsInput(familyId, variants, rows);
    setErrors(draft.errors);
    if (!draft.input) return;
    setIsBusy(true);
    try {
      onSaved((await call("families.addVariants", draft.input)).variants);
    } catch (caughtError) {
      setErrors([messageOf(caughtError)]);
    } finally {
      setIsBusy(false);
    }
  };

  return { isBusy, save };
}
