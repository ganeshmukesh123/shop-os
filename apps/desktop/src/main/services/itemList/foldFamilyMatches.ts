import { MIN_FAMILY_ROW_ITEMS } from "../../repositories/ItemListRepository/constants";
import type { IListedMatch } from "./types";

/** A search match: the item's id and its family's. */
export interface IItemMatch {
  id: string;
  familyId: string;
}

/** How many of the tile's items each family has: { family-apex: 3 }. */
export function countItemsByFamily(
  familyIdByItem: ReadonlyMap<string, string>,
): Map<string, number> {
  const countByFamily = new Map<string, number>();
  familyIdByItem.forEach((familyId) => {
    countByFamily.set(familyId, (countByFamily.get(familyId) ?? 0) + 1);
  });
  return countByFamily;
}

/**
 * Search matches in rank order, with every match inside a family of 2 or more items in the tile
 * folded into that family's entry once, at its first match, which the grid opens at (spec 021
 * research D2, SC-004). Only ids and counts: the page's rows are read afterwards.
 */
export function foldFamilyMatches(
  matches: readonly IItemMatch[],
  itemCountByFamily: ReadonlyMap<string, number>,
): IListedMatch[] {
  const foldedFamilyIds = new Set<string>();
  return matches.flatMap((match): IListedMatch[] => {
    const itemCount = itemCountByFamily.get(match.familyId) ?? 1;
    const isFamilyRow = itemCount >= MIN_FAMILY_ROW_ITEMS;
    if (isFamilyRow === false) {
      return [{ ...match, isFamilyRow, itemCount: 1 }];
    }
    const isFamilyAlreadyListed = foldedFamilyIds.has(match.familyId);
    foldedFamilyIds.add(match.familyId);
    return isFamilyAlreadyListed ? [] : [{ ...match, isFamilyRow, itemCount }];
  });
}
