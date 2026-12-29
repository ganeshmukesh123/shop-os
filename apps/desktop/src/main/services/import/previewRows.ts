import {
  resolveImportSelection,
  type IDuplicateGroup,
  type IImportFamily,
  type IImportPreviewRow,
  type ImportPreviewRowResult,
} from "@shopos/core";
import type { IReadyShade } from "./shadeImport";
import type { IShadePlan } from "./shadePlan";

export const FIRST_PREVIEW_PAGE_LIMIT = 50;

/** Exact counts across all preview rows plus the first page (spec 020 M5). */
export function summarizePreviewRows(rows: readonly IImportPreviewRow[]) {
  return {
    rowsTotal: rows.length,
    selectableCount: rows.filter((row) => row.isSelectable).length,
    defaultSelectedCount: rows.filter((row) => row.isSelectable && row.startsTicked).length,
    firstRows: rows.slice(0, FIRST_PREVIEW_PAGE_LIMIT),
  };
}

const itemRowKey = (rowNumber: number) => `item:${rowNumber}`;
const shadeRowKey = (rowNumber: number) => `shade:${rowNumber}`;

function itemVariantLabel(family: IImportFamily, axes: Record<string, string>): string {
  const axisValues = Object.values(axes).filter((value) => value.length > 0);
  return axisValues.length > 0 ? `${family.name} ${axisValues.join(" ")}` : family.name;
}

function itemRowResult(isAlreadyInShop: boolean, isPossibleDup: boolean): ImportPreviewRowResult {
  if (isAlreadyInShop) {
    return "unchanged";
  }
  return isPossibleDup ? "possible_duplicate" : "new";
}

function shadeRowResult(isNewShade: boolean, hasNewVersion: boolean): ImportPreviewRowResult {
  if (isNewShade) {
    return "new";
  }
  return hasNewVersion ? "new_version" : "unchanged";
}

/** Build ordered selectable preview rows for an item import (spec 020 M5, research D9). */
export function buildItemPreviewRows(
  families: readonly IImportFamily[],
  alreadyInShop: readonly number[],
  duplicateGroups: readonly IDuplicateGroup[],
): IImportPreviewRow[] {
  const inShopRows = new Set(alreadyInShop);
  const duplicateRows = new Set(duplicateGroups.flatMap((group) => group.rows));
  const rows: IImportPreviewRow[] = [];
  for (const family of families) {
    for (const variant of family.variants) {
      const isAlreadyInShop = inShopRows.has(variant.rowNumber);
      const isPossibleDup = !isAlreadyInShop && duplicateRows.has(variant.rowNumber);
      rows.push({
        key: itemRowKey(variant.rowNumber),
        rowNumber: variant.rowNumber,
        label: itemVariantLabel(family, variant.axes),
        secondaryLabel: family.brandName ?? family.kind,
        result: itemRowResult(isAlreadyInShop, isPossibleDup),
        isSelectable: !isAlreadyInShop,
        startsTicked: !isAlreadyInShop && !isPossibleDup,
      });
    }
  }
  return rows.sort((first, second) => first.rowNumber - second.rowNumber);
}

function shadeFormulaLabel(
  shadeCode: string,
  shadeName: string,
  formula: IReadyShade["formulas"][number],
): string {
  const packParts = [formula.productName, formula.baseType, formula.packSize].filter(
    (part) => part.length > 0,
  );
  const packSuffix = packParts.length > 0 ? ` (${packParts.join(" ")})` : "";
  return `${shadeCode} — ${shadeName}${packSuffix}`;
}

/**
 * Build ordered selectable preview rows for a shade import (spec 020 M5, research D9).
 * One row per pack formula so multi-pack updates can be picked independently while keeping
 * each formula's colorant lines together atomically.
 */
export function buildShadePreviewRows(plans: readonly IShadePlan[]): IImportPreviewRow[] {
  return plans
    .flatMap((plan) => {
      const { shade, formulas } = plan.ready;
      const isNewShade = plan.existingShadeId === null;
      return formulas.map((formula, formulaIndex): IImportPreviewRow => {
        const hasNewVersion = !isNewShade && plan.versions[formulaIndex] !== null;
        const isSelectable = isNewShade || hasNewVersion;
        return {
          key: shadeRowKey(formula.rowNumber),
          rowNumber: formula.rowNumber,
          label: shadeFormulaLabel(shade.shadeCode, shade.shadeName, formula),
          secondaryLabel: `${formula.lines.length} colorant(s)`,
          result: shadeRowResult(isNewShade, hasNewVersion),
          isSelectable,
          startsTicked: isSelectable,
        };
      });
    })
    .sort((first, second) => first.rowNumber - second.rowNumber);
}

/** Filter item families down to the selected rows; rejects unknown keys or empty selection. */
export function selectItemFamilies(
  families: readonly IImportFamily[],
  previewRows: readonly IImportPreviewRow[],
  excludeKeys: readonly string[],
): IImportFamily[] {
  const selectedKeys = new Set(
    resolveImportSelection(previewRows, excludeKeys).map((row) => row.key),
  );
  return families
    .map((family) => ({
      ...family,
      variants: family.variants.filter((variant) =>
        selectedKeys.has(itemRowKey(variant.rowNumber)),
      ),
    }))
    .filter((family) => family.variants.length > 0);
}

/** Filter shade formulas down to the selected pack keys; rejects unknown keys or empty selection. */
export function selectReadyShades(
  ready: readonly IReadyShade[],
  previewRows: readonly IImportPreviewRow[],
  excludeKeys: readonly string[],
): IReadyShade[] {
  const selectedKeys = new Set(
    resolveImportSelection(previewRows, excludeKeys).map((row) => row.key),
  );
  return ready
    .map((entry) => {
      const keptIndices = entry.formulas
        .map((formula, formulaIndex) =>
          selectedKeys.has(shadeRowKey(formula.rowNumber)) ? formulaIndex : -1,
        )
        .filter((formulaIndex) => formulaIndex >= 0);
      return {
        ...entry,
        shade: {
          ...entry.shade,
          formulas: keptIndices.map((formulaIndex) => entry.shade.formulas[formulaIndex]!),
        },
        formulas: keptIndices.map((formulaIndex) => entry.formulas[formulaIndex]!),
      };
    })
    .filter((entry) => entry.formulas.length > 0);
}
