import { AXIS_KEYS, type AxisKey } from "../catalogue/axisSignature";

/** A problem in an imported file: its row (1 is the header) and column, in words. */
export interface IImportError {
  row: number;
  column: string;
  message: string;
}

/** The item file's own columns (our template; OI-3 maps a Tally export onto it). */
export const ITEM_COLUMNS = {
  family: "Family",
  kind: "Kind",
  brand: "Brand",
  category: "Category",
  unit: "Unit",
  price: "Price",
  purchasePrice: "Purchase price",
  opening: "Opening stock",
  hsn: "HSN",
  petroleumClass: "Petroleum class",
  declaredQuantity: "Declared quantity",
  declaredUnit: "Declared unit",
  sealedPack: "Sealed pack",
} as const;
export type ItemColumn = keyof typeof ITEM_COLUMNS;

const REQUIRED: readonly ItemColumn[] = ["family", "unit", "price"];

/**
 * Standard TallyPrime Stock Item Excel/CSV header aliases (spec 002 T076, research OI-3 / Q1).
 * Checked only when the canonical Shop OS header is absent. Bare "Name" also maps to family when
 * at least one other Tally-specific header identifies the export; Part No./Alias search-name
 * import is deferred until item import persists search names.
 */
const TALLY_COLUMN_ALIASES: Partial<Record<ItemColumn, readonly string[]>> = {
  family: ["Stock Item", "Stock Item Name"],
  category: ["Under", "Stock Group"],
  unit: ["Units", "Base Units"],
  price: ["Standard Selling Price", "Selling Price", "Rate"],
  purchasePrice: ["Standard Cost", "Opening Rate"],
  opening: ["Opening Balance", "Opening Qty"],
  hsn: ["HSN/SAC", "HSN Code"],
};

const TALLY_NON_FAMILY_ALIASES: readonly string[] = Object.entries(TALLY_COLUMN_ALIASES)
  .filter(([column]) => column !== "family")
  .flatMap(([, aliases]) => aliases ?? []);

const TALLY_NAME_FALLBACK = "Name";

/** "pack_size" is headed "Pack size"; "brand" is the family's brand, not an attribute. */
const axisLabel = (key: AxisKey) => key.charAt(0).toUpperCase() + key.slice(1).replace("_", " ");
const ATTRIBUTE_KEYS = AXIS_KEYS.filter((key) => key !== "brand");

export interface IColumnMap {
  indexOf: Partial<Record<ItemColumn, number>>;
  attributes: { key: AxisKey; label: string; index: number }[];
  errors: IImportError[];
}

/**
 * Where each known column is, by its header (canonical Shop OS header first, then TallyPrime
 * aliases), ignoring case and spaces at the ends. Attributes keep the file's column order.
 */
function findHeaderIndex(header: readonly string[], labels: readonly string[]): number {
  const position = (label: string) =>
    header.findIndex((cell) => cell.trim().toLowerCase() === label.toLowerCase());
  const matchedLabel = labels.find((label) => position(label) >= 0);
  return matchedLabel === undefined ? -1 : position(matchedLabel);
}

export function mapItemColumns(header: readonly string[]): IColumnMap {
  const indexOf: IColumnMap["indexOf"] = {};
  (Object.keys(ITEM_COLUMNS) as ItemColumn[]).forEach((column) => {
    const labels = [ITEM_COLUMNS[column], ...(TALLY_COLUMN_ALIASES[column] ?? [])];
    const index = findHeaderIndex(header, labels);
    const hasColumn = index >= 0;
    if (hasColumn) {
      indexOf[column] = index;
    }
  });
  const hasOtherTallyHeader = findHeaderIndex(header, TALLY_NON_FAMILY_ALIASES) >= 0;
  const fallbackNameIndex = hasOtherTallyHeader
    ? findHeaderIndex(header, [TALLY_NAME_FALLBACK])
    : -1;
  const shouldUseTallyName = indexOf.family === undefined && fallbackNameIndex >= 0;
  if (shouldUseTallyName) {
    indexOf.family = fallbackNameIndex;
  }
  const attributes = ATTRIBUTE_KEYS.map((key) => ({
    key,
    label: axisLabel(key),
    index: findHeaderIndex(header, [axisLabel(key)]),
  }))
    .filter((attribute) => attribute.index >= 0)
    .sort((left, right) => left.index - right.index);
  const errors = REQUIRED.filter((column) => indexOf[column] === undefined).map((column) => ({
    row: 1,
    column: ITEM_COLUMNS[column],
    message: `The file needs a ${ITEM_COLUMNS[column]} column`,
  }));
  return { indexOf, attributes, errors };
}
