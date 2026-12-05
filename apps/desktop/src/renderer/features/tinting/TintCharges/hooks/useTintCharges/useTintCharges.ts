import { useState } from "react";
import { call, messageOf } from "../../../../../shared/api/api";
import { useToast } from "../../../../../shared/components/Toast";
import { uiText } from "../../../../../shared/text/strings";
import { toRules, type IChargeRowText } from "../../chargeRows";
import { DEFAULT_CHARGE_UNIT } from "../../constants";
import { useChargeRules } from "../useChargeRules";

/** Load, edit and save the tint charge per pack size (spec 002 T066). */
export function useTintCharges() {
  const toast = useToast();
  const { rows, setRows, isLocked, loadError, retry } = useChargeRules();
  const [error, setError] = useState<string | null>(null);

  const change = (key: string, patch: Partial<IChargeRowText>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const addRow = () =>
    setRows((current) => [
      ...current,
      { key: crypto.randomUUID(), sizeText: "", unit: DEFAULT_CHARGE_UNIT, chargeText: "" },
    ]);
  const removeRow = (key: string) => setRows((current) => current.filter((row) => row.key !== key));

  const save = async () => {
    if (isLocked) {
      return;
    }
    const rules = toRules(rows);
    if (!rules) return setError(uiText.tinting.charges.incomplete);
    try {
      await call("tint.charges.save", { rules });
      setError(null);
      toast("success", uiText.tinting.charges.saved);
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  return { rows, isLocked, loadError, retry, error, change, addRow, removeRow, save };
}
