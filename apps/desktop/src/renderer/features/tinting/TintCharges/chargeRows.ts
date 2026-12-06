import {
  formatQuantity,
  paiseToInput,
  parseQuantity,
  parseRupees,
  type ITintChargeRow,
} from "@shopos/core";

/** A charge row as typed: the pack size in its own unit (4 litre, 500 ml, 20 kg) and rupees. */
export interface IChargeRowText {
  key: string;
  sizeText: string;
  /** The declared unit the size is in; billing matches it to the can's declared unit */
  unit: string;
  chargeText: string;
}

export const toRowText = (rule: ITintChargeRow): IChargeRowText => ({
  key: crypto.randomUUID(),
  sizeText: formatQuantity(rule.declaredQtyMilli),
  unit: rule.declaredUom,
  chargeText: paiseToInput(rule.chargePaise),
});

/** The rules to save, or null when any row lacks a size above 0 or a charge. Each keeps its unit. */
export function toRules(rows: readonly IChargeRowText[]): ITintChargeRow[] | null {
  const rules = rows.map((row) => ({
    declaredQtyMilli: parseQuantity(row.sizeText) ?? 0,
    declaredUom: row.unit,
    chargePaise: parseRupees(row.chargeText),
  }));
  const isComplete = rules.every((rule) => rule.declaredQtyMilli > 0 && rule.chargePaise !== null);
  return isComplete ? rules.map((rule) => ({ ...rule, chargePaise: rule.chargePaise! })) : null;
}

/** Which boxes of a row `toRules` refuses: a pack size not above 0, or a charge that is not rupees. */
export const chargeRowIssues = (row: IChargeRowText) => ({
  isSizeInvalid: (parseQuantity(row.sizeText) ?? 0) <= 0,
  isChargeInvalid: parseRupees(row.chargeText) === null,
});
