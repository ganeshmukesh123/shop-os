import type { IItemListFamilyRow, IItemListItemRow, IItemListRow } from "@shopos/core";

/**
 * Search matches in rank order, with every match inside a listed family folded into that family's
 * row once, at its first match, which the grid opens at (spec 021 research D2, SC-004).
 */
export function foldFamilyMatches(
  matches: readonly IItemListItemRow[],
  familyRows: ReadonlyMap<string, IItemListFamilyRow>,
): IItemListRow[] {
  const foldedFamilyIds = new Set<string>();
  return matches.flatMap((match): IItemListRow[] => {
    const familyRow = familyRows.get(match.familyId);
    const isFamilyAlreadyListed = foldedFamilyIds.has(match.familyId);
    if (familyRow === undefined) {
      return [match];
    }
    foldedFamilyIds.add(match.familyId);
    return isFamilyAlreadyListed ? [] : [{ ...familyRow, matchedVariantId: match.id }];
  });
}
