import { useEffect, useState } from "react";
import type { ITintFormulaVersion } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";

/** A shade's formula versions, read when the shade is chosen (spec 002 T096). */
export function useFormulaVersions(shadeId: string) {
  const [formulas, setFormulas] = useState<ITintFormulaVersion[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Read the chosen shade's versions from main
  useEffect(() => {
    let isCurrent = true;
    call("tint.formulas.list", { shadeId })
      .then((found) => isCurrent && setFormulas(found.formulas))
      .catch((caughtError: unknown) => isCurrent && setError(messageOf(caughtError)));
    return () => {
      isCurrent = false;
    };
  }, [shadeId]);

  return { formulas, error };
}
