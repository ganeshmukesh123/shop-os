import type { ItemTile } from "@shopos/core";

export interface ITileLabelProps {
  tile: ItemTile;
  isChosen: boolean;
  /** "214", or "–" until the counts load */
  countText: string;
}
