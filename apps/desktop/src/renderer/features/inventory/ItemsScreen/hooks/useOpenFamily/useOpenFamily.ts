import { useState } from "react";

const closed = (filterKey: string) => ({ filterKey, familyId: null as string | null });

/** One open family grid on Items (US3): kept across reloads (FR-012), reset on filter change. */
export function useOpenFamily(filterKey = "") {
  const [state, setState] = useState(() => closed(filterKey));
  if (state.filterKey !== filterKey) setState(closed(filterKey));
  const active = state.filterKey === filterKey ? state : closed(filterKey);
  const toggleFamily = (familyId: string) =>
    setState(active.familyId === familyId ? closed(filterKey) : { filterKey, familyId });
  return { openFamilyId: active.familyId, toggleFamily };
}
