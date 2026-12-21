import { useRef, useState } from "react";

const closed = (filterKey: string) => ({
  filterKey,
  familyId: null as string | null,
  focusVariantId: null as string | null,
  focusSeq: 0,
});

/** One open family grid on Items (US3): kept across reloads (FR-012), reset on filter change. */
export function useOpenFamily(filterKey = "") {
  const [state, setState] = useState(() => closed(filterKey));
  const seqRef = useRef(0);
  if (state.filterKey !== filterKey) setState(closed(filterKey));
  const active = state.filterKey === filterKey ? state : closed(filterKey);
  const openAt = (familyId: string, focusVariantId: string) =>
    setState({ filterKey, familyId, focusVariantId, focusSeq: ++seqRef.current });
  const toggleFamily = (familyId: string) =>
    setState(
      active.familyId === familyId
        ? closed(filterKey)
        : { filterKey, familyId, focusVariantId: null, focusSeq: ++seqRef.current },
    );
  return {
    openFamilyId: active.familyId,
    focusVariantId: active.focusVariantId,
    focusSeq: active.focusSeq,
    toggleFamily,
    openAt,
  };
}
