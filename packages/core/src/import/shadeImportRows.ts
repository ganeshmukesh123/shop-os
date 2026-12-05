import { parseQuantity } from "../quantity";
import type { IImportError } from "./importColumns";

/** The shade file's columns (FR-013): one row per colorant of one formula. */
export const SHADE_COLUMNS = {
  shadeCode: "Shade code",
  shadeName: "Shade name",
  brand: "Brand",
  baseType: "Base type",
  pack: "Pack",
  colorant: "Colorant",
  ml: "ml",
} as const;
type ShadeColumn = keyof typeof SHADE_COLUMNS;
const REQUIRED: readonly ShadeColumn[] = [
  "shadeCode",
  "shadeName",
  "baseType",
  "pack",
  "colorant",
  "ml",
];

export interface IImportShade {
  shadeCode: string;
  shadeName: string;
  brandName: string | null;
  rowNumbers: number[];
  formulas: {
    /** The formula's first row, for problems found later (a can the shop lacks) */
    rowNumber: number;
    baseType: string;
    packSize: string;
    lines: { colorantName: string; qtyMilli: number }[];
  }[];
}

interface IShadeRow {
  rowNumber: number;
  shadeCode: string;
  shadeName: string;
  brandName: string | null;
  baseType: string;
  packSize: string;
  colorantName: string;
  qtyMilli: number;
}

function readShadeRow(
  cell: (column: ShadeColumn) => string,
  rowNumber: number,
  knownColorants?: readonly string[],
) {
  const errors: IImportError[] = [];
  const fail = (column: ShadeColumn, message: string) =>
    errors.push({ row: rowNumber, column: SHADE_COLUMNS[column], message });
  (["shadeCode", "shadeName", "baseType", "pack", "colorant"] as const)
    .filter((column) => cell(column) === "")
    .forEach((column) => fail(column, `${SHADE_COLUMNS[column]} is required`));
  const colorantName = cell("colorant");
  if (colorantName && knownColorants && !knownColorants.includes(colorantName)) {
    fail("colorant", `Colorant "${colorantName}" is not one of the shop's colorants`);
  }
  const qtyMilli = parseQuantity(cell("ml"));
  if (qtyMilli === null || qtyMilli <= 0) fail("ml", "ml must be more than 0, like 12.5");
  const row: IShadeRow = {
    rowNumber,
    shadeCode: cell("shadeCode"),
    shadeName: cell("shadeName"),
    brandName: cell("brand") || null,
    baseType: cell("baseType"),
    packSize: cell("pack"),
    colorantName,
    qtyMilli: qtyMilli ?? 0,
  };
  return { row, errors };
}

/** A shade is its brand (ignoring case) and code: codes are unique per brand (data-model). */
const shadeKeyOf = (row: IShadeRow) =>
  JSON.stringify([(row.brandName ?? "").toLowerCase(), row.shadeCode]);
const formulaKeyOf = (row: IShadeRow) => JSON.stringify([row.baseType, row.packSize]);

/** One shade from its rows: a formula for each base type and pack, colorants in file order. */
function toShade(rows: readonly IShadeRow[]): IImportShade {
  const [first] = rows as [IShadeRow];
  const formulaKeys = [...new Set(rows.map(formulaKeyOf))];
  return {
    shadeCode: first.shadeCode,
    shadeName: first.shadeName,
    brandName: first.brandName,
    rowNumbers: rows.map((row) => row.rowNumber),
    formulas: formulaKeys.map((formulaKey) => {
      const formulaRows = rows.filter((row) => formulaKeyOf(row) === formulaKey);
      return {
        rowNumber: formulaRows[0]!.rowNumber,
        baseType: formulaRows[0]!.baseType,
        packSize: formulaRows[0]!.packSize,
        lines: formulaRows.map(({ colorantName, qtyMilli }) => ({ colorantName, qtyMilli })),
      };
    }),
  };
}

/**
 * A shade card file's rows (header first) as shades and formulas (spec 002 T071, FR-013). Every
 * problem is reported with its row and column; a shade (brand and code) with any bad row is left
 * out whole, so no formula is saved with a colorant missing.
 */
export function readShadeImportRows(
  rows: readonly (readonly string[])[],
  options: { knownColorants?: readonly string[] } = {},
): { shades: IImportShade[]; errors: IImportError[] } {
  const [header = [], ...body] = rows;
  const indexOf = (column: ShadeColumn) =>
    header.findIndex((label) => label.trim().toLowerCase() === SHADE_COLUMNS[column].toLowerCase());
  const missing = REQUIRED.filter((column) => indexOf(column) < 0);
  if (missing.length > 0) {
    const message = (column: ShadeColumn) => `The file needs a ${SHADE_COLUMNS[column]} column`;
    return {
      shades: [],
      errors: missing.map((column) => ({
        row: 1,
        column: SHADE_COLUMNS[column],
        message: message(column),
      })),
    };
  }
  const read = body.map((cells, bodyIndex) =>
    readShadeRow(
      (column) => (cells[indexOf(column)] ?? "").trim(),
      bodyIndex + 2,
      options.knownColorants,
    ),
  );
  const badShades = new Set(
    read.filter(({ errors }) => errors.length > 0).map(({ row }) => shadeKeyOf(row)),
  );
  const byShade = new Map<string, IShadeRow[]>();
  read
    .map(({ row }) => row)
    .filter((row) => row.shadeCode && !badShades.has(shadeKeyOf(row)))
    .forEach((row) => byShade.set(shadeKeyOf(row), [...(byShade.get(shadeKeyOf(row)) ?? []), row]));
  return {
    shades: [...byShade.values()].map(toShade),
    errors: read.flatMap(({ errors }) => errors),
  };
}
