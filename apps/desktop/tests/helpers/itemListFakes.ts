import type { IItemCounts, IItemListItemRow, IItem, ItemTile } from "@shopos/core";
import type { FakeCommandHandlers } from "./fakeShopos";

/** An `Item` as items.listRows sends it (spec 021): code and family filled in for the test. */
export function toItemListRow(item: IItem): IItemListItemRow {
  return {
    kind: "item",
    id: item.id,
    name: item.name,
    itemCode: `ITM-${item.id}`,
    unit: item.unit,
    allowsDecimal: item.allowsDecimal,
    pricePaise: item.pricePaise,
    stockMilli: item.stockMilli,
    isActive: item.active,
    needsCorrection: item.needsCorrection,
    familyId: item.familyId ?? `family-${item.id}`,
  };
}

const IS_IN_TILE: Record<ItemTile, (item: IItem) => boolean> = {
  allActive: (item) => item.active,
  needsCorrection: (item) => item.active && item.needsCorrection,
  families: () => false,
  inactive: (item) => !item.active,
};

function countTiles(items: readonly IItem[]): IItemCounts {
  return {
    allActive: items.filter(IS_IN_TILE.allActive).length,
    needsCorrection: items.filter(IS_IN_TILE.needsCorrection).length,
    families: 0,
    inactive: items.filter(IS_IN_TILE.inactive).length,
  };
}

/**
 * Fake items.counts and items.listRows over a fixed list, filtered by tile as main does. With
 * `showAll`, every item is listed whatever the tile: for tests written before the tiles that only
 * care that a row is there.
 */
export function itemListFakes(items: readonly IItem[], showAll = false): FakeCommandHandlers {
  return {
    "items.counts": () => countTiles(items),
    "items.listRows": ({ tile }) => {
      const listed = showAll ? items : items.filter(IS_IN_TILE[tile]);
      return {
        rows: listed.map(toItemListRow),
        total: listed.length,
        itemTotal: listed.length,
      };
    },
  };
}
