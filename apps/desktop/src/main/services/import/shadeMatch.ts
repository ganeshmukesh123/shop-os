import {
  SHADE_COLUMNS,
  type IBrandShade,
  type IImportError,
  type IImportShade,
} from "@shopos/core";
import type { IBaseCan, ImportRepository } from "../../repositories/ImportRepository";

/** One formula of a shade: its base can and colorants in the shop, ready to save. */
export interface IReadyFormula {
  rowNumber: number;
  productName: string;
  baseType: string;
  packSize: string;
  baseVariantId: string;
  lines: { colorantVariantId: string; qtyMilli: number }[];
}

/** A shade from the file under its brand, with its cans and colorants found in the shop. */
export type IReadyShade = IBrandShade<IReadyFormula>;

type ITintCatalogue = ReturnType<ImportRepository["tintCatalogue"]>;

/** One formula's can and colorants in the product's cans, or the problems that keep it out. */
function matchFormula(
  shade: IImportShade,
  formula: IImportShade["formulas"][number],
  context: { productCans: readonly IBaseCan[]; catalogue: ITintCatalogue },
): { formula: IReadyFormula | null; errors: IImportError[] } {
  const can = context.productCans.find(
    (candidate) =>
      candidate.axes.base_type === formula.baseType &&
      candidate.axes.pack_size === formula.packSize,
  );
  const canMessage = `${shade.brandName ?? "This product"} has no ${formula.baseType} ${formula.packSize} can`;
  const errors: IImportError[] = [
    ...(can ? [] : [{ row: formula.rowNumber, column: "Base type", message: canMessage }]),
    ...formula.lines
      .filter((line) => context.catalogue.ambiguousColorants.has(line.colorantName))
      .map((line) => ({
        row: formula.rowNumber,
        column: "Colorant",
        message: `Colorant "${line.colorantName}" is the name of more than one item. Rename one of them`,
      })),
  ];
  const lines = formula.lines.map((line) => ({
    colorantVariantId: context.catalogue.colorantIdByName.get(line.colorantName)!,
    qtyMilli: line.qtyMilli,
  }));
  const readyFormula: IReadyFormula | null =
    can && errors.length === 0
      ? {
          rowNumber: formula.rowNumber,
          productName: shade.brandName ?? "",
          baseType: formula.baseType,
          packSize: formula.packSize,
          baseVariantId: can.variantId,
          lines,
        }
      : null;
  return { formula: readyFormula, errors };
}

/**
 * Why the shade's product (the file's Brand cell, a base paint family) gives it no brand, or
 * undefined when its cans share one brand (owner decision C; two families of one name: never
 * take the first).
 */
function productProblemOf(shade: IImportShade, productCans: readonly IBaseCan[]) {
  const familyCount = new Set(productCans.map((can) => can.familyId)).size;
  const isAmbiguous = familyCount > 1;
  if (isAmbiguous) {
    return `Two base paints are called ${shade.brandName}. Rename one of them`;
  }
  const isBrandless = productCans.some((can) => can.brandId === null);
  return isBrandless ? `${shade.brandName} has no brand. Set its brand on the item first.` : "";
}

/**
 * A file's shade against the shop (spec 002 FR-013): its product's cans by name, base type and
 * pack, and its colorants by name. The shade takes the product family's brand (owner decision
 * C); a shade with any problem is left out whole, with the problem on its formula's first row.
 */
export function matchShade(
  shade: IImportShade,
  catalogue: ITintCatalogue,
): { ready: IReadyShade | null; errors: IImportError[] } {
  const product = (shade.brandName ?? "").toLowerCase();
  const productCans = catalogue.baseCans.filter((can) => can.familyName.toLowerCase() === product);
  const problem = productProblemOf(shade, productCans);
  if (problem) {
    const row = shade.rowNumbers[0]!;
    return { ready: null, errors: [{ row, column: SHADE_COLUMNS.brand, message: problem }] };
  }
  const matched = shade.formulas.map((formula) =>
    matchFormula(shade, formula, { productCans, catalogue }),
  );
  const formulas = matched.flatMap((match) => (match.formula ? [match.formula] : []));
  const isComplete = formulas.length === matched.length;
  return {
    ready: isComplete ? { brandId: productCans[0]!.brandId!, shade, formulas } : null,
    errors: matched.flatMap((match) => match.errors),
  };
}
