import { useEffect, useState } from "react";
import { call, messageOf } from "../../../../../shared/api/api";
import { toRowText, type IChargeRowText } from "../../chargeRows";

/**
 * The saved charges as rows, read from main when the tab opens and again on Retry. Editing is
 * locked until they have loaded: tint.charges.save replaces every rule, so saving rows that never
 * loaded would wipe the 4 L ₹60.00 charge (spec 002 FR-015).
 */
export function useChargeRules() {
  const [rows, setRows] = useState<IChargeRowText[]>([]);
  const [isLocked, setIsLocked] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadCount, setLoadCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setLoadError(null);
    call("tint.charges.list", {})
      .then((found) => {
        if (isCurrent) {
          setRows(found.rules.map(toRowText));
          setIsLocked(false);
        }
      })
      .catch((caughtError: unknown) => isCurrent && setLoadError(messageOf(caughtError)));
    return () => {
      isCurrent = false;
    };
  }, [loadCount]);

  const retry = () => setLoadCount((count) => count + 1);
  return { rows, setRows, isLocked, loadError, retry };
}
