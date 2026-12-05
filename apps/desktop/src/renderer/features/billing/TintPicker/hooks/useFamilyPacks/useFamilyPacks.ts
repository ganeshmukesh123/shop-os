import { useEffect, useState } from "react";
import type { IVariant } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";

const isSellableCan = (variant: IVariant) => variant.isActive && !variant.mergedIntoId;

/** The product's cans, read from main once when the desk opens, or why they could not be read. */
export function useFamilyPacks(familyId: string) {
  const [packs, setPacks] = useState<IVariant[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Another product's cans or error never show while this product's cans load
  useEffect(() => {
    setPacks([]);
    setLoadError(null);
    let isCurrent = true;
    call("families.get", { id: familyId })
      .then((detail) => isCurrent && setPacks(detail.variants.filter(isSellableCan)))
      .catch((caughtError: unknown) => isCurrent && setLoadError(messageOf(caughtError)));
    return () => {
      isCurrent = false;
    };
  }, [familyId]);

  return { packs, loadError };
}
