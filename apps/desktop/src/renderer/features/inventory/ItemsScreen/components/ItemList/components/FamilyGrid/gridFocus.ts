import type { IFamilyGrid } from "@shopos/core";

/** The first item of the first tab, focused when the grid opens. */
export const firstItemOf = (grid: IFamilyGrid): string | null =>
  grid.tabs[0]?.cells.flat().find((cell) => cell !== null)?.variantId ?? null;
