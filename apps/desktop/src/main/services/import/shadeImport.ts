import { readShadeImportRows, type IImportError, type IImportShade } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { Ctx } from "../../db/seed";
import { ImportRepository } from "../../repositories/ImportRepository";
import { TintRepository } from "../../repositories/TintRepository";
import type { DB } from "../../db/connection";
import { CatalogueService } from "../catalogue";
import { brandIdByName, planShades } from "./shadePlan";

/** A shade from the file with its cans and colorants found in the shop, ready to save. */
export interface IReadyShade {
  shade: IImportShade;
  formulas: { baseVariantId: string; lines: { colorantVariantId: string; qtyMilli: number }[] }[];
}

/**
 * Check a shade file against the shop (spec 002 T076, FR-013): colorants by name, and each
 * formula's can by the product (the file's Brand), base type and pack. A shade with a can the shop
 * lacks is left out whole, with the problem on the formula's first row.
 */
export function checkShadeFile(handle: Handle, ctx: Ctx, rows: readonly (readonly string[])[]) {
  const catalogue = new ImportRepository(handle, ctx).tintCatalogue();
  const read = readShadeImportRows(rows, {
    knownColorants: [...catalogue.colorantIdByName.keys()],
  });
  const errors: IImportError[] = [...read.errors];
  const ready = read.shades.flatMap((shade): IReadyShade[] => {
    const product = (shade.brandName ?? "").toLowerCase();
    const formulas = shade.formulas.map((formula) => {
      const can = catalogue.baseCans.find(
        (candidate) =>
          candidate.familyName.toLowerCase() === product &&
          candidate.axes.base_type === formula.baseType &&
          candidate.axes.pack_size === formula.packSize,
      );
      if (!can) {
        const message = `${shade.brandName ?? "This product"} has no ${formula.baseType} ${formula.packSize} can`;
        errors.push({ row: formula.rowNumber, column: "Base type", message });
      }
      return can
        ? {
            baseVariantId: can.variantId,
            lines: formula.lines.map((line) => ({
              colorantVariantId: catalogue.colorantIdByName.get(line.colorantName)!,
              qtyMilli: line.qtyMilli,
            })),
          }
        : null;
    });
    return formulas.every((formula) => formula !== null)
      ? [{ shade, formulas: formulas as IReadyShade["formulas"] }]
      : [];
  });
  return { ready, errors: errors.sort((first, second) => first.row - second.row) };
}

/**
 * Inside the caller's transaction (OD-6): plan again against the shop as it is now, then save
 * new shades (under their brand, made by name if needed) and the new formula versions only.
 */
export function saveShades(handle: Handle, ctx: Ctx, ready: readonly IReadyShade[]) {
  const tints = new TintRepository(handle, ctx);
  const catalogue = new CatalogueService(handle as unknown as DB, ctx);
  const totals = { shadesCreated: 0, formulasCreated: 0 };
  planShades(handle, ctx, ready).forEach((plan) => {
    const { shade, formulas } = plan.ready;
    const brandId =
      brandIdByName(handle, ctx, shade.brandName) ??
      (shade.brandName ? catalogue.saveBrand({ name: shade.brandName }).brand.id : null);
    const shadeId =
      plan.existingShadeId ??
      tints.insertShade({
        shadeCode: shade.shadeCode,
        shadeName: shade.shadeName,
        brandId,
        shadeCard: null,
        source: "library",
        customerLabel: null,
        siteLabel: null,
      }).id;
    totals.shadesCreated += plan.existingShadeId ? 0 : 1;
    formulas.forEach((formula, formulaIndex) => {
      const version = plan.versions[formulaIndex];
      if (version === null || version === undefined) return;
      tints.insertFormula({
        shadeId,
        baseVariantId: formula.baseVariantId,
        version,
        lines: formula.lines,
      });
      totals.formulasCreated += 1;
    });
  });
  return totals;
}
