import type { IItemCounts, ItemTile } from "@shopos/core";

export interface IItemTilesProps {
  /** null while the counts load */
  counts: IItemCounts | null;
  chosenTile: ItemTile;
  onChoose: (tile: ItemTile) => void;
}
