import { useEffect, useState } from "react";
import type { IVariant } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";

const isSellableCan = (variant: IVariant) => variant.isActive && !variant.mergedIntoId;

/** The product's cans and brand, read from main once when the desk opens, or why they could not be read. */
export function useFamilyPacks(familyId: string) {
  const [packs, setPacks] = useState<IVariant[]>([]);
  const [brandId, setBrandId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(familyId.length > 0);

  // Another product's cans, brand or error never show while this product's cans load
  useEffect(() => {
    setPacks([]);
    setBrandId(null);
    setLoadError(null);
    const isEmptyFamily = familyId.length === 0;
    if (isEmptyFamily) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    let isCurrent = true;
    call("families.get", { id: familyId })
      .then((detail) => {
        if (isCurrent) {
          setPacks(detail.variants.filter(isSellableCan));
          setBrandId(detail.family?.brandId ?? null);
          setIsLoading(false);
        }
      })
      .catch((caughtError: unknown) => {
        if (isCurrent) {
          setLoadError(messageOf(caughtError));
          setIsLoading(false);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [familyId]);

  return { packs, brandId, loadError, isLoading };
}
