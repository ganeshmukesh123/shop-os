import type { IItemSearchRow, ISearchResult, IItem } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { ItemRepository } from "../../repositories/ItemRepository";

/**
 * The bill search's rows (contracts items.search) for ranked results: a variant as its Item, a
 * family of several as one row with the stock of all its active variants and its lowest price.
 */
export function toSearchRows(
  handle: Handle,
  ctx: ICtx,
  results: readonly ISearchResult[],
): IItemSearchRow[] {
  const items = new ItemRepository(handle, ctx);
  const families = new FamilyRepository(handle, ctx);
  return results.flatMap((result): IItemSearchRow[] => {
    if (result.kind === "variant") {
      const item = items.get(result.id);
      if (!item) return [];
      const family = item.familyId ? families.getFamily(item.familyId) : null;
      const basePaintKind = family?.kind === "base_paint" ? { familyKind: family.kind } : {};
      return [{ ...variantRow(result, item), ...basePaintKind }];
    }
    const family = families.getFamily(result.id);
    const live = families
      .listVariants(result.id)
      .filter((variant) => variant.isActive && variant.mergedIntoId === null);
    if (!family || live.length === 0) return [];
    return [
      {
        kind: "family",
        familyKind: family.kind,
        id: family.id,
        displayName: family.name,
        matchedBy: result.tier,
        stockMilli: live.reduce((total, variant) => total + variant.stockMilli, 0),
        pricePaise: Math.min(...live.map((variant) => variant.sellingPricePaise)),
        item: null,
      },
    ];
  });
}

const variantRow = (result: ISearchResult, item: IItem): IItemSearchRow => ({
  kind: "variant",
  id: item.id,
  displayName: item.name,
  matchedBy: result.tier,
  stockMilli: item.stockMilli,
  pricePaise: item.pricePaise,
  item,
});
