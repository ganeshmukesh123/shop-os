import { isAxisKey, type IFamilyGrid } from "@shopos/core";
import { uiText } from "../../../../../../../shared/text/strings";

const hasVariantInGrid = (grid: IFamilyGrid, variantId: string | null): boolean =>
  variantId !== null &&
  grid.tabs.some((tab) => tab.cells.flat().some((cell) => cell?.variantId === variantId));

/** The tab holding the item to focus, or the first tab. */
export const tabIndexOf = (grid: IFamilyGrid, variantId: string | null): number =>
  Math.max(
    0,
    grid.tabs.findIndex((tab) => tab.cells.flat().some((cell) => cell?.variantId === variantId)),
  );

/** The first item of the first tab, focused when no search chose one. */
export const firstItemOf = (grid: IFamilyGrid): string | null =>
  grid.tabs[0]?.cells.flat().find((cell) => cell !== null)?.variantId ?? null;

/** The matched item when it sits in the grid, or else the first tab's first item. */
export const resolveFirstFocusId = (
  grid: IFamilyGrid,
  focusVariantId: string | null,
): string | null => (hasVariantInGrid(grid, focusVariantId) ? focusVariantId : firstItemOf(grid));

/** The side attribute's name for the corner header: "base_type" gives "Base paint". */
export function rowAxisTitleOf(axisKey: string | undefined): string {
  const key = axisKey ?? "";
  const word = isAxisKey(key) ? uiText.familyRow.axisWords[key].one : key;
  return word.charAt(0).toUpperCase() + word.slice(1);
}
