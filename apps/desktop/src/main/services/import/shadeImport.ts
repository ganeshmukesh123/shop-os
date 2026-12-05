import { readShadeImportRows, type IImportError, type IImportShade } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { Ctx } from "../../db/seed";
import { ImportRepository } from "../../repositories/ImportRepository";
import { TintRepository } from "../../repositories/TintRepository";

/** A shade from the file with its cans and colorants found in the shop, ready to save. */
export interface IReadyShade {
  shade: IImportShade;
  formulas: { baseVariantId: string; lines: { colorantVariantId: string; qtyMilli: number }[] }[];
}

type ITintCatalogue = ReturnType<ImportRepository["tintCatalogue"]>;

/** One formula's can and colorants in the shop, or the problems that keep it out (FR-013). */
function matchFormula(
  shade: IImportShade,
  formula: IImportShade["formulas"][number],
  catalogue: ITintCatalogue,
): { formula: IReadyShade["formulas"][number] | null; errors: IImportError[] } {
  const product = (shade.brandName ?? "").toLowerCase();
  const can = catalogue.baseCans.find(
    (candidate) =>
      candidate.familyName.toLowerCase() === product &&
      candidate.axes.base_type === formula.baseType &&
      candidate.axes.pack_size === formula.packSize,
  );
  const canMessage = `${shade.brandName ?? "This product"} has no ${formula.baseType} ${formula.packSize} can`;
  const errors: IImportError[] = [
    ...(can ? [] : [{ row: formula.rowNumber, column: "Base type", message: canMessage }]),
    ...formula.lines
      .filter((line) => catalogue.ambiguousColorants.has(line.colorantName))
      .map((line) => ({
        row: formula.rowNumber,
        column: "Colorant",
        message: `Colorant "${line.colorantName}" is the name of more than one item. Rename one of them`,
      })),
  ];
  const lines = formula.lines.map((line) => ({
    colorantVariantId: catalogue.colorantIdByName.get(line.colorantName)!,
    qtyMilli: line.qtyMilli,
  }));
  return {
    formula: can && errors.length === 0 ? { baseVariantId: can.variantId, lines } : null,
    errors,
  };
}

/**
 * Check a shade file against the shop (spec 002 T076, FR-013): colorants by name, and each
 * formula's can by the product (the file's Brand), base type and pack. A shade with a can the shop
 * lacks, or with a colorant name two colorants share, is left out whole, with the problem on the
 * formula's first row.
 */
export function checkShadeFile(handle: Handle, ctx: Ctx, rows: readonly (readonly string[])[]) {
  const catalogue = new ImportRepository(handle, ctx).tintCatalogue();
  const read = readShadeImportRows(rows, {
    knownColorants: [...catalogue.colorantIdByName.keys()],
  });
  const errors: IImportError[] = [...read.errors];
  const ready = read.shades.flatMap((shade): IReadyShade[] => {
    const matched = shade.formulas.map((formula) => matchFormula(shade, formula, catalogue));
    errors.push(...matched.flatMap((match) => match.errors));
    const formulas = matched.flatMap((match) => (match.formula ? [match.formula] : []));
    return formulas.length === matched.length ? [{ shade, formulas }] : [];
  });
  return { ready, errors: errors.sort((first, second) => first.row - second.row) };
}

/** Inside the caller's transaction: each shade as a library shade with its first formulas. */
export function saveShades(handle: Handle, ctx: Ctx, ready: readonly IReadyShade[]) {
  const tints = new TintRepository(handle, ctx);
  let formulasCreated = 0;
  ready.forEach(({ shade, formulas }) => {
    const saved = tints.insertShade({
      shadeCode: shade.shadeCode,
      shadeName: shade.shadeName,
      brandId: null,
      shadeCard: null,
      source: "library",
      customerLabel: null,
      siteLabel: null,
    });
    formulas.forEach((formula) => {
      tints.insertFormula({
        shadeId: saved.id,
        baseVariantId: formula.baseVariantId,
        version: 1,
        lines: formula.lines,
      });
      formulasCreated += 1;
    });
  });
  return { shadesCreated: ready.length, formulasCreated };
}
