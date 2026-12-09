import { useState } from "react";

/**
 * Which family's grid is open on Items (spec 021 US3): one at a time, so the list stays short.
 * It stays open across reloads, so a saved change keeps the cashier where they were (FR-012).
 */
export function useOpenFamily() {
  const [openFamilyId, setOpenFamilyId] = useState<string | null>(null);
  const toggleFamily = (familyId: string) =>
    setOpenFamilyId((current) => (current === familyId ? null : familyId));
  return { openFamilyId, toggleFamily };
}
