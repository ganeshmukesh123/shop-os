import { useEffect, useState } from "react";
import type { IFamilyGrid } from "@shopos/core";
import { call, messageOf } from "../../api/api";

/**
 * The family's grid (families.grid), or the reason it could not be read. A new refreshKey reads
 * it again after a change; the last grid stays shown meanwhile, so the focused cell keeps focus.
 */
export function useFamilyGrid(familyId: string, refreshKey = 0) {
  const [grid, setGrid] = useState<IFamilyGrid | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    call("families.grid", { familyId })
      .then((loaded) => {
        if (isCurrent) {
          setGrid(loaded);
          setError(null);
        }
      })
      .catch((caughtError) => {
        if (isCurrent) {
          setError(messageOf(caughtError));
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [familyId, refreshKey]);
  return { grid, error };
}
