import { useEffect, useState } from "react";
import type { IFamilyDetail } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";

/** The family being added to, read when the screen opens (spec 002 T100). */
export function useFamilyDetail(familyId: string, onError: (message: string) => void) {
  const [detail, setDetail] = useState<IFamilyDetail | null>(null);

  // Read the family once per id (onError is the caller's setter, so it is not a dependency)
  useEffect(() => {
    let isCurrent = true;
    call("families.get", { id: familyId })
      .then((found) => isCurrent && setDetail(found))
      .catch((caughtError: unknown) => isCurrent && onError(messageOf(caughtError)));
    return () => {
      isCurrent = false;
    };
  }, [familyId]);

  return detail;
}
