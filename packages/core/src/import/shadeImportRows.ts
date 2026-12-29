import { parseQuantity } from "../quantity";
import {
  SHADE_CODE_MAX_LENGTH,
  SHADE_NAME_MAX_LENGTH,
  canonicalShadeCode,
} from "../tinting/shadeCode";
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

/** The longest code and name a library shade keeps (tint_shade CHECK constraints). */
const MAX_LENGTH = {
  shadeCode: SHADE_CODE_MAX_LENGTH,
  shadeName: SHADE_NAME_MAX_LENGTH,
} as const;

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
  (
    [
      ["shadeCode", canonicalShadeCode(cell("shadeCode"))],
      ["shadeName", cell("shadeName")],
    ] as const
  )
    .filter(([column, value]) => value.length > MAX_LENGTH[column])
    .forEach(([column]) =>
      fail(column, `${SHADE_COLUMNS[column]} can be at most ${MAX_LENGTH[column]} characters`),
    );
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

/** A shade is its brand (ignoring case) and canonical code: codes are unique per brand (data-model). */
const shadeKeyOf = (row: IShadeRow) =>
  JSON.stringify([(row.brandName ?? "").toLowerCase(), canonicalShadeCode(row.shadeCode)]);
const formulaKeyOf = (row: IShadeRow) => JSON.stringify([row.baseType, row.packSize]);

/** A colorant listed again in the same formula (tint_formula_line_colorant_uq), on the later row. */
function repeatedColorantErrors(rows: readonly IShadeRow[]): IImportError[] {
  const firstRowByKey = new Map<string, IShadeRow>();
  const errors: IImportError[] = [];
  for (const row of rows) {
    const key = JSON.stringify([shadeKeyOf(row), formulaKeyOf(row), row.colorantName]);
    const firstRow = firstRowByKey.get(key);
    if (!firstRow) {
      firstRowByKey.set(key, row);
    } else {
      errors.push({
        row: row.rowNumber,
        column: SHADE_COLUMNS.colorant,
        message: `Colorant "${row.colorantName}" is already in this formula, on row ${firstRow.rowNumber}. List it once`,
      });
    }
  }
  return errors;
}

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

/** The shades with no bad row, each from its rows in file order. */
function goodShadesOf(shadeRows: readonly IShadeRow[], errors: readonly IImportError[]) {
  const badRowNumbers = new Set(errors.map((error) => error.row));
  const badShades = new Set(
    shadeRows.filter((row) => badRowNumbers.has(row.rowNumber)).map(shadeKeyOf),
  );
  const byShade = new Map<string, IShadeRow[]>();
  shadeRows
    .filter((row) => row.shadeCode && !badShades.has(shadeKeyOf(row)))
    .forEach((row) => byShade.set(shadeKeyOf(row), [...(byShade.get(shadeKeyOf(row)) ?? []), row]));
  return [...byShade.values()].map(toShade);
}

/**
 * A shade card file's rows (header first) as shades and formulas (spec 002 T071, FR-013). Every
 * problem is reported with its row and column, including a code or name too long to keep and a
 * colorant listed twice in one formula; a shade (brand and code) with any bad row is left out
 * whole, so no formula is saved with a colorant missing.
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
  const shadeRows = read.map(({ row }) => row);
  const errors = [
    ...read.flatMap((reading) => reading.errors),
    ...repeatedColorantErrors(shadeRows),
  ];
  return {
    shades: goodShadesOf(shadeRows, errors),
    errors: errors.sort((first, second) => first.row - second.row),
  };
}
