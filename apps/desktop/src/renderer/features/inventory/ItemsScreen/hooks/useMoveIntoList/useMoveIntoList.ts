import { useRef } from "react";
import type { IItemListRow } from "@shopos/core";

/**
 * ↓ from the search (spec 021 SC-004): a family the search matched inside opens at that item;
 * otherwise the focus goes to the first row's first button.
 */
export function useMoveIntoList(
  rows: readonly IItemListRow[],
  openAt: (familyId: string, variantId: string) => void,
) {
  const listRef = useRef<HTMLTableElement>(null);
  const moveIntoList = () => {
    const firstRow = rows[0];
    const isMatchedFamily = firstRow?.kind === "family" && firstRow.matchedVariantId !== null;
    if (isMatchedFamily) {
      openAt(firstRow.familyId, firstRow.matchedVariantId ?? "");
      return;
    }
    listRef.current?.querySelector<HTMLButtonElement>("tbody button")?.focus();
  };
  return { listRef, moveIntoList };
}
