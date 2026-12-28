import { useState } from "react";
import { call, messageOf } from "../../../../../shared/api/api";
import { useToast } from "../../../../../shared/components/Toast";
import { uiText } from "../../../../../shared/text/strings";
import { evaluateChargeRows, type IChargeRowIssues, type IChargeRowText } from "../../chargeRows";
import { DEFAULT_CHARGE_UNIT } from "../../constants";
import { useChargeRules } from "../useChargeRules";

const EMPTY_KEYS: ReadonlySet<string> = new Set();

function activeRefusedIssues(
  rows: readonly IChargeRowText[],
  refusedKeys: ReadonlySet<string>,
): Record<string, IChargeRowIssues> {
  if (refusedKeys.size === 0) return {};
  const { issuesByRowKey } = evaluateChargeRows(rows);
  return Object.fromEntries(Object.entries(issuesByRowKey).filter(([key]) => refusedKeys.has(key)));
}

/** Load, edit and save the tint charge per pack size (spec 002 T066). */
export function useTintCharges() {
  const toast = useToast();
  const { rows, setRows, isLocked, loadError, retry } = useChargeRules();
  const [refusedKeys, setRefusedKeys] = useState<ReadonlySet<string>>(EMPTY_KEYS);
  const [serverError, setServerError] = useState<string | null>(null);

  const syncAfterEdit = (nextRows: IChargeRowText[]) => {
    setServerError(null);
    setRows(nextRows);
    if (refusedKeys.size > 0) {
      setRefusedKeys(new Set(Object.keys(activeRefusedIssues(nextRows, refusedKeys))));
    }
  };

  const save = async () => {
    if (isLocked) return;
    const evaluated = evaluateChargeRows(rows);
    if (!evaluated.rules) {
      setServerError(null);
      setRefusedKeys(new Set(Object.keys(evaluated.issuesByRowKey)));
      return;
    }
    setRefusedKeys(EMPTY_KEYS);
    setServerError(null);
    try {
      await call("tint.charges.save", { rules: evaluated.rules });
      toast("success", uiText.tinting.charges.saved);
    } catch (caughtError) {
      setServerError(messageOf(caughtError));
    }
  };

  const issuesByRowKey = activeRefusedIssues(rows, refusedKeys);
  const error =
    Object.keys(issuesByRowKey).length > 0 ? uiText.tinting.charges.incomplete : serverError;
  return {
    rows,
    isLocked,
    loadError,
    retry,
    error,
    issuesByRowKey,
    change: (key: string, patch: Partial<IChargeRowText>) =>
      syncAfterEdit(rows.map((row) => (row.key === key ? { ...row, ...patch } : row))),
    addRow: () => {
      setServerError(null);
      setRows((current) => [
        ...current,
        { key: crypto.randomUUID(), sizeText: "", unit: DEFAULT_CHARGE_UNIT, chargeText: "" },
      ]);
    },
    removeRow: (key: string) => syncAfterEdit(rows.filter((row) => row.key !== key)),
    save,
  };
}
