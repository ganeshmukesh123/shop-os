import { formatQuantity, parseQuantity, type IUnitConversion } from "@shopos/core";
import { fillText } from "../../../../shared/text/fillText";
import { uiText } from "../../../../shared/text/strings";
import type { IConversionRow, IConversionRowIssues } from "./types";

/** A key for React to tell rows apart; never saved. */
const newRowKey = () => crypto.randomUUID();

/** The saved conversions as editable rows: 90000 milli of metre in a roll shows as "90". */
export function toRows(conversions: readonly IUnitConversion[]): IConversionRow[] {
  return conversions.map((conversion) => ({
    key: newRowKey(),
    uomCode: conversion.uomCode,
    holdsText: formatQuantity(conversion.factorMilli),
  }));
}

export const emptyRow = (): IConversionRow => ({ key: newRowKey(), uomCode: "", holdsText: "" });

/** "1 roll = 90 metre" for a row with a unit and a valid quantity, else null. */
export function exampleOf(row: IConversionRow, baseUnit: string): string | null {
  const factorMilli = parseQuantity(row.holdsText);
  if (row.uomCode === "" || factorMilli === null || factorMilli === 0) return null;
  return fillText(uiText.family.units.example, {
    unit: row.uomCode,
    quantity: formatQuantity(factorMilli),
    baseUnit,
  });
}

function countUnitCodes(rows: readonly IConversionRow[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.uomCode !== "") counts.set(row.uomCode, (counts.get(row.uomCode) ?? 0) + 1);
  }
  return counts;
}

function inspectRow(row: IConversionRow, codeCounts: ReadonlyMap<string, number>) {
  const factorMilli = parseQuantity(row.holdsText);
  const isMissingUnit = row.uomCode === "";
  const isRepeatedUnit = !isMissingUnit && (codeCounts.get(row.uomCode) ?? 0) > 1;
  const isUnitInvalid = isMissingUnit || isRepeatedUnit;
  const isHoldsInvalid = !isMissingUnit && (factorMilli === null || factorMilli === 0);
  const issues: IConversionRowIssues = {
    ...(isUnitInvalid ? { isUnitInvalid: true } : {}),
    ...(isHoldsInvalid ? { isHoldsInvalid: true } : {}),
  };
  return {
    isMissingUnit,
    isRepeatedUnit,
    isHoldsInvalid,
    issues,
    conversion: { uomCode: row.uomCode, factorMilli: factorMilli ?? 0 },
  };
}

/** The variants.setConversions list, row issues, and any refusal reasons (main checks again). */
export function buildConversions(rows: readonly IConversionRow[]): {
  errors: string[];
  issues: Record<string, IConversionRowIssues>;
  conversions: { uomCode: string; factorMilli: number }[];
} {
  const text = uiText.family.units;
  const codeCounts = countUnitCodes(rows);
  const checked = rows.map((row) => ({ row, ...inspectRow(row, codeCounts) }));
  const issues = Object.fromEntries(
    checked
      .filter((entry) => entry.issues.isUnitInvalid || entry.issues.isHoldsInvalid)
      .map((entry) => [entry.row.key, entry.issues]),
  );
  const errors = [
    checked.some((entry) => entry.isMissingUnit) ? text.unitRequired : null,
    checked.some((entry) => entry.isRepeatedUnit) ? text.repeated : null,
    ...checked
      .filter((entry) => entry.isHoldsInvalid)
      .map((entry) => fillText(text.factorInvalid, { unit: entry.row.uomCode })),
  ].filter((message): message is string => message !== null);
  return {
    errors,
    issues,
    conversions: errors.length === 0 ? checked.map((entry) => entry.conversion) : [],
  };
}

/** What is wrong in each row, by row key; rows with nothing wrong are left out. */
export const conversionRowIssues = (
  rows: readonly IConversionRow[],
): Record<string, IConversionRowIssues> => buildConversions(rows).issues;
