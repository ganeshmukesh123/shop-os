import { useCallback, useEffect, useState } from "react";
import type { IItemCounts } from "@shopos/core";
import { call } from "../../../../shared/api/api";

/** The Items screen's four tile counts (items.counts); null until the first answer. */
export function useItemCounts() {
  const [counts, setCounts] = useState<IItemCounts | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    call("items.counts", {})
      .then((loadedCounts) => isCurrent && setCounts(loadedCounts))
      .catch(() => isCurrent && setCounts(null));
    return () => {
      isCurrent = false;
    };
  }, [tick]);
  const reload = useCallback(() => setTick((previousTick) => previousTick + 1), []);
  return { counts, reload };
}
