import { useState } from "react";
import { call, messageOf } from "../../../../shared/api/api";
import { buildConversions, emptyRow, toRows } from "./conversionRows";
import type { IConversionRow, IUseUnitConversionsOptions } from "./types";

/** The logic of the other-units panel (spec 002 T037): edit rows, then variants.setConversions. */
export function useUnitConversions({ variantId, conversions }: IUseUnitConversionsOptions) {
  const [rows, setRows] = useState<IConversionRow[]>(() => toRows(conversions));
  const [isValidationShown, setIsValidationShown] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);

  const applyRows = (nextRows: IConversionRow[]) => {
    setIsSaved(false);
    setServerError(null);
    setRows(nextRows);
    if (isValidationShown && buildConversions(nextRows).errors.length === 0) {
      setIsValidationShown(false);
    }
  };

  const updateRow = (key: string, change: Partial<IConversionRow>) =>
    applyRows(rows.map((row) => (row.key === key ? { ...row, ...change } : row)));

  const save = async () => {
    const draft = buildConversions(rows);
    if (draft.errors.length > 0) {
      setServerError(null);
      setIsValidationShown(true);
      return;
    }
    setIsValidationShown(false);
    setServerError(null);
    try {
      const saved = await call("variants.setConversions", {
        variantId,
        conversions: draft.conversions,
      });
      setRows(toRows(saved.conversions));
      setIsSaved(true);
    } catch (caughtError) {
      setServerError(messageOf(caughtError));
    }
  };

  // While a validation refusal is active, both messages and row marks follow the current rows.
  const validation = isValidationShown ? buildConversions(rows) : null;
  const serverErrors = serverError ? [serverError] : [];
  const errors = validation ? validation.errors : serverErrors;
  const issues = validation ? validation.issues : {};

  return {
    rows,
    errors,
    issues,
    isSaved,
    save,
    addRow: () => applyRows([...rows, emptyRow()]),
    removeRow: (key: string) => applyRows(rows.filter((row) => row.key !== key)),
    setUnit: (key: string, uomCode: string) => updateRow(key, { uomCode }),
    setHolds: (key: string, holdsText: string) => updateRow(key, { holdsText }),
  };
}
