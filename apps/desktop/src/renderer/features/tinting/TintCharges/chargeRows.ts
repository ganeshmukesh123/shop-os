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

/** Which boxes of one charge row are invalid. */
export interface IChargeRowIssues {
  isSizeInvalid: boolean;
  isChargeInvalid: boolean;
}

export const NO_CHARGE_ROW_ISSUES: IChargeRowIssues = {
  isSizeInvalid: false,
  isChargeInvalid: false,
};

function parseChargeRow(row: IChargeRowText) {
  const declaredQtyMilli = parseQuantity(row.sizeText) ?? 0;
  const chargePaise = parseRupees(row.chargeText);
  return {
    rule: { declaredQtyMilli, declaredUom: row.unit, chargePaise },
    issues: {
      isSizeInvalid: declaredQtyMilli <= 0,
      isChargeInvalid: chargePaise === null,
    },
  };
}

/** Validate all charge rows once, returning saveable rules (when complete) and per-row issues. */
export function evaluateChargeRows(rows: readonly IChargeRowText[]): {
  rules: ITintChargeRow[] | null;
  issuesByRowKey: Record<string, IChargeRowIssues>;
} {
  const parsed = rows.map((row) => ({ key: row.key, ...parseChargeRow(row) }));
  const issuesByRowKey: Record<string, IChargeRowIssues> = {};
  for (const entry of parsed) {
    if (entry.issues.isSizeInvalid || entry.issues.isChargeInvalid) {
      issuesByRowKey[entry.key] = entry.issues;
    }
  }
  const rules =
    Object.keys(issuesByRowKey).length === 0
      ? parsed.map(({ rule }) => ({ ...rule, chargePaise: rule.chargePaise! }))
      : null;
  return { rules, issuesByRowKey };
}

/** The rules to save, or null when any row lacks a size above 0 or a charge. Each keeps its unit. */
export const toRules = (rows: readonly IChargeRowText[]): ITintChargeRow[] | null =>
  evaluateChargeRows(rows).rules;

/** Which boxes of a row `toRules` refuses: a pack size not above 0, or a charge that is not rupees. */
export const chargeRowIssues = (row: IChargeRowText): IChargeRowIssues =>
  parseChargeRow(row).issues;
