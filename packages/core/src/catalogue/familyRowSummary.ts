/** A word for one and for many, from the screen's text ("size", "sizes"). */
export interface IWordForms {
  one: string;
  many: string;
}

/** One attribute of a family row and how many values its items use. */
export interface IFamilyAxisCount {
  label: IWordForms;
  valueCount: number;
}

/** The stock of some items in one unit (a single item, or a sum per unit). */
export interface IUnitStock {
  stockMilli: number;
  unit: string;
}

const AXIS_SEPARATOR = " × ";

const countedWord = ({ label, valueCount }: IFamilyAxisCount): string =>
  `${valueCount} ${valueCount === 1 ? label.one : label.many}`;

/**
 * A family row's attribute line (spec 021 data-model): [base paint 3, size 2] gives
 * "3 base paints × 2 sizes". The words come from the caller, so a translation changes them.
 */
export function describeFamilyRow(axes: readonly IFamilyAxisCount[]): string {
  return axes.map(countedWord).join(AXIS_SEPARATOR);
}

/**
 * The family's total stock in thousandths of its one unit: 10 pcs + 20 pcs = 30 pcs. A unit can be
 * typed by the shop, so "Pcs" and "pcs" are one unit, shown as the first item's. Items in
 * different units cannot be added, so mixed units (or no items) give null (research D9).
 */
export function familyStockTotal(parts: readonly IUnitStock[]): IUnitStock | null {
  const units = new Set(parts.map((part) => part.unit.toLowerCase()));
  const hasOneUnit = units.size === 1;
  if (hasOneUnit) {
    const stockMilli = parts.reduce((total, part) => total + part.stockMilli, 0);
    return { stockMilli, unit: parts[0]!.unit };
  }
  return null;
}
