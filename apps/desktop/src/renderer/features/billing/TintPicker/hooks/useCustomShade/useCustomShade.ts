import { useId, useRef, useState } from "react";
import type { IItem, ITintShade } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { uiText } from "../../../../../shared/text/strings";
import { useColorantSearch } from "../useColorantSearch";
import { amountMilliOf, missingShadeFields } from "./missingShadeFields";
import type { ICustomShadeDraft, IDraftColorant } from "./types";

/** The colorant lines in thousandths of a ml, or null if any amount is missing or not above 0. */
function linesOf(colorants: readonly IDraftColorant[]) {
  const lines = colorants.map((colorant) => ({
    colorantVariantId: colorant.item.id,
    qtyMilli: amountMilliOf(colorant.amountText),
  }));
  return lines.length > 0 && lines.every((line) => line.qtyMilli > 0) ? lines : null;
}

/** The labels typed, without empty ones. */
const labelsOf = (draft: ICustomShadeDraft) => ({
  ...(draft.customerLabel.trim() ? { customerLabel: draft.customerLabel.trim() } : {}),
  ...(draft.siteLabel.trim() ? { siteLabel: draft.siteLabel.trim() } : {}),
});

const emptyDraftFor = (customerName: string): ICustomShadeDraft => ({
  name: "",
  customerLabel: customerName,
  siteLabel: "",
  colorants: [],
});

/** A custom shade for the chosen can (spec 002 T064, FR-016), saved with tint.customShade.save. */
export function useCustomShade(
  baseVariantId: string,
  customerName: string,
  onSaved: (shade: ITintShade) => void,
) {
  const errorId = useId();
  const search = useColorantSearch();
  const [draft, setDraft] = useState<ICustomShadeDraft>(() => emptyDraftFor(customerName));
  const [error, setError] = useState<string | null>(null);
  const [isIncomplete, setIsIncomplete] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // Read at once by a second click, before the disabled button has rendered: one shade per Save
  const isSavingNow = useRef(false);
  const change = (patch: Partial<ICustomShadeDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    if (isIncomplete) {
      setIsIncomplete(false);
      setError(null);
    }
  };

  const save = async () => {
    const lines = linesOf(draft.colorants);
    if (draft.name.trim() === "" || lines === null) {
      setIsIncomplete(true);
      return setError(uiText.bill.tintPicker.custom.incomplete);
    }
    setIsIncomplete(false);
    if (isSavingNow.current) {
      return undefined;
    }
    isSavingNow.current = true;
    setIsSaving(true);
    try {
      const input = { shadeName: draft.name.trim(), ...labelsOf(draft), baseVariantId, lines };
      onSaved((await call("tint.customShade.save", input)).shade);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      isSavingNow.current = false;
      setIsSaving(false);
    }
    return undefined;
  };

  const addColorant = (item: IItem) =>
    change({ colorants: [...draft.colorants, { item, amountText: "" }] });
  const removeColorant = (itemId: string) =>
    change({ colorants: draft.colorants.filter((colorant) => colorant.item.id !== itemId) });
  const missing = missingShadeFields(draft, isIncomplete);
  return {
    search,
    draft,
    change,
    addColorant,
    removeColorant,
    error,
    errorId,
    missing,
    isSaving,
    save,
  };
}
