import type { IFamilyGrid } from "@shopos/core";

/** The tab holding the item to focus, or the first tab. */
export const tabIndexOf = (grid: IFamilyGrid, variantId: string | null): number =>
  Math.max(
    0,
    grid.tabs.findIndex((tab) => tab.cells.flat().some((cell) => cell?.variantId === variantId)),
  );

/** The first item of the first tab, focused when no search chose one. */
export const firstItemOf = (grid: IFamilyGrid): string | null =>
  grid.tabs[0]?.cells.flat().find((cell) => cell !== null)?.variantId ?? null;
