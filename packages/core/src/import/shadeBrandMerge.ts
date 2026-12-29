import { canonicalShadeCode } from "../tinting/shadeCode";
import type { IImportError } from "./importColumns";
import { SHADE_COLUMNS, type IImportShade } from "./shadeImportRows";

/** A file's shade with the brand its product belongs to and its formulas found in the shop. */
export interface IBrandShade<TFormula> {
  brandId: string;
  shade: IImportShade;
  formulas: TFormula[];
}

/** The shades of one brand and code, as one: every row and every formula, in file order. */
function joinShades<TFormula>(group: readonly IBrandShade<TFormula>[]): IBrandShade<TFormula> {
  const [first] = group as [IBrandShade<TFormula>];
  return {
    brandId: first.brandId,
    shade: {
      ...first.shade,
      rowNumbers: group.flatMap((member) => member.shade.rowNumbers),
      formulas: group.flatMap((member) => member.shade.formulas),
    },
    formulas: group.flatMap((member) => member.formulas),
  };
}

/** A problem on the first row of each shade in the group named unlike the first. */
function nameErrorsOf<TFormula>(group: readonly IBrandShade<TFormula>[]): IImportError[] {
  const [first] = group as [IBrandShade<TFormula>];
  const firstRow = first.shade.rowNumbers[0];
  return group
    .filter((member) => member.shade.shadeName !== first.shade.shadeName)
    .map((member) => ({
      row: member.shade.rowNumbers[0]!,
      column: SHADE_COLUMNS.shadeName,
      message: `Shade ${first.shade.shadeCode} is "${first.shade.shadeName}" on row ${firstRow}. Give the shade one name`,
    }));
}

/**
 * Shades of one brand and code become ONE shade with a formula per base can (owner decision 3A,
 * spec 002 FR-013): Asian Paints 7974 listed for Royale and for Apcolite is one shade. When the
 * products name the code differently, each differing shade is reported and the code left out.
 */
export function mergeShadesByBrand<TFormula>(shades: readonly IBrandShade<TFormula>[]): {
  shades: IBrandShade<TFormula>[];
  errors: IImportError[];
} {
  const byBrandCode = new Map<string, IBrandShade<TFormula>[]>();
  shades.forEach((brandShade) => {
    const key = JSON.stringify([
      brandShade.brandId,
      canonicalShadeCode(brandShade.shade.shadeCode),
    ]);
    byBrandCode.set(key, [...(byBrandCode.get(key) ?? []), brandShade]);
  });
  const groups = [...byBrandCode.values()];
  const hasOneName = (group: readonly IBrandShade<TFormula>[]) => nameErrorsOf(group).length === 0;
  return {
    shades: groups.filter(hasOneName).map(joinShades),
    errors: groups.flatMap(nameErrorsOf),
  };
}
