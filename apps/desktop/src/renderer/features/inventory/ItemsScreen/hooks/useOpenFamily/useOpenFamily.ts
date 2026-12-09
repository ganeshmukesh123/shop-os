import { useState } from "react";

interface IOpenFamily {
  familyId: string;
  /** The item a search matched, focused when the grid opens */
  focusVariantId: string | null;
}

/**
 * Which family's grid is open on Items (spec 021 US3): one at a time, so the list stays short.
 * It stays open across reloads, so a saved change keeps the cashier where they were (FR-012).
 */
export function useOpenFamily() {
  const [openFamily, setOpenFamily] = useState<IOpenFamily | null>(null);
  const toggleFamily = (familyId: string) =>
    setOpenFamily((current) =>
      current?.familyId === familyId ? null : { familyId, focusVariantId: null },
    );
  const openAt = (familyId: string, focusVariantId: string) =>
    setOpenFamily({ familyId, focusVariantId });
  return {
    openFamilyId: openFamily?.familyId ?? null,
    focusVariantId: openFamily?.focusVariantId ?? null,
    toggleFamily,
    openAt,
  };
}
