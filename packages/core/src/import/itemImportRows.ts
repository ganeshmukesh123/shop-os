import type { FamilyKind } from "../catalogue/variantDraft";
import { ITEM_COLUMNS, mapItemColumns, type IImportError } from "./importColumns";
import { readItemRow, type IImportedRow } from "./itemImportCells";

/** A family read from the file, with its variants, ready for families.create. */
export interface IImportFamily {
  name: string;
  kind: FamilyKind;
  brandName: string | null;
  categoryName: string | null;
  axisKeys: string[];
  rowNumbers: number[];
  variants: (IImportedRow["variant"] & { axes: Record<string, string>; rowNumber: number })[];
}

export interface IItemImportRead {
  families: IImportFamily[];
  errors: IImportError[];
  /** Units used in the file that the shop does not have yet, each once */
  missingUnits: string[];
}

/** A family's identity: its name and brand, ignoring case (FR-ITM-008, research D5). */
export const importFamilyKey = (familyName: string, brandName: string | null) =>
  JSON.stringify([familyName.toLowerCase(), (brandName ?? "").toLowerCase()]);

/** Rows of the same family name and brand make one family. */
const familyKeyOf = (row: IImportedRow) => importFamilyKey(row.familyName, row.brandName);

/** Good rows grouped by family, in the order each family first appears. */
function groupByFamily(rows: readonly IImportedRow[]): IImportedRow[][] {
  const byFamily = new Map<string, IImportedRow[]>();
  rows.forEach((row) =>
    byFamily.set(familyKeyOf(row), [...(byFamily.get(familyKeyOf(row)) ?? []), row]),
  );
  return [...byFamily.values()];
}

/** A family is one kind (D10): a row whose kind differs from the family's first row is a problem. */
const kindErrorsOf = (familyRows: readonly IImportedRow[]): IImportError[] => {
  const [first] = familyRows as [IImportedRow];
  return familyRows
    .filter((row) => row.kind !== first.kind)
    .map((row) => ({
      row: row.rowNumber,
      column: ITEM_COLUMNS.kind,
      message: `Kind must be ${first.kind}, like row ${first.rowNumber} of ${first.familyName}`,
    }));
};

const sameKindRows = (familyRows: readonly IImportedRow[]) =>
  familyRows.filter((row) => row.kind === familyRows[0]!.kind);

/** One family from its rows: the attributes any of them uses, in file order (FR-001). */
function toFamily(rows: readonly IImportedRow[], attributeOrder: readonly string[]): IImportFamily {
  const [first] = rows as [IImportedRow];
  const axisKeys = attributeOrder.filter((key) => rows.some((row) => row.attributeValues[key]));
  return {
    name: first.familyName,
    kind: first.kind,
    brandName: first.brandName,
    categoryName: first.categoryName,
    axisKeys,
    rowNumbers: rows.map((row) => row.rowNumber),
    variants: rows.map((row) => ({
      ...row.variant,
      axes: row.attributeValues,
      rowNumber: row.rowNumber,
    })),
  };
}

/**
 * An item file's rows (header first) as families and variants (spec 002 T070, FR-011). Every
 * problem is reported with its row and column; a row with a problem is left out, and so is a
 * row whose kind differs from its family's first row.
 */
export function readItemImportRows(
  rows: readonly (readonly string[])[],
  options: { knownUnits?: readonly string[] } = {},
): IItemImportRead {
  const [header = [], ...body] = rows;
  const columns = mapItemColumns(header);
  if (columns.errors.length > 0) return { families: [], errors: columns.errors, missingUnits: [] };
  const read = body.map((cells, bodyIndex) =>
    readItemRow(cells, bodyIndex + 2, columns, options.knownUnits),
  );
  const familyGroups = groupByFamily(read.flatMap(({ row }) => (row ? [row] : [])));
  const errors = [
    ...read.flatMap((reading) => reading.errors),
    ...familyGroups.flatMap(kindErrorsOf),
  ];
  const attributeOrder = columns.attributes.map(({ key }) => key);
  const units = body.map((cells) => (cells[columns.indexOf.unit!] ?? "").trim());
  const missingUnits = options.knownUnits
    ? [...new Set(units.filter((unit) => unit && !options.knownUnits!.includes(unit)))]
    : [];
  return {
    families: familyGroups.map((familyRows) => toFamily(sameKindRows(familyRows), attributeOrder)),
    errors: errors.sort((left, right) => left.row - right.row),
    missingUnits,
  };
}
