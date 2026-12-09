import type { IItemListFamilyRow } from "@shopos/core";

/** A search match: the item's id and its family's. */
export interface IItemMatch {
  id: string;
  familyId: string;
}

/**
 * Search matches in rank order, with every match inside a listed family folded into that family's
 * row once, at its first match, which the grid opens at (spec 021 research D2, SC-004).
 */
export function foldFamilyMatches<TMatch extends IItemMatch>(
  matches: readonly TMatch[],
  familyRows: ReadonlyMap<string, IItemListFamilyRow>,
): (TMatch | IItemListFamilyRow)[] {
  const foldedFamilyIds = new Set<string>();
  return matches.flatMap((match): (TMatch | IItemListFamilyRow)[] => {
    const familyRow = familyRows.get(match.familyId);
    const isFamilyAlreadyListed = foldedFamilyIds.has(match.familyId);
    if (familyRow === undefined) {
      return [match];
    }
    foldedFamilyIds.add(match.familyId);
    return isFamilyAlreadyListed ? [] : [{ ...familyRow, matchedVariantId: match.id }];
  });
}
