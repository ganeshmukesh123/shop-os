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

/** Build ordered selectable preview rows for a shade import (spec 020 M5, research D9). */
export function buildShadePreviewRows(plans: readonly IShadePlan[]): IImportPreviewRow[] {
  return plans
    .map((plan): IImportPreviewRow => {
      const { shade } = plan.ready;
      const firstRowNumber = shade.rowNumbers[0] ?? 0;
      const isNewShade = plan.existingShadeId === null;
      const hasNewVersion = !isNewShade && plan.versions.some((version) => version !== null);
      const isSelectable = isNewShade || hasNewVersion;
      return {
        key: shadeRowKey(firstRowNumber),
        rowNumber: firstRowNumber,
        label: `${shade.shadeCode} — ${shade.shadeName}`,
        secondaryLabel: `${plan.ready.formulas.length} pack formula(s)`,
        result: shadeRowResult(isNewShade, hasNewVersion),
        isSelectable,
        startsTicked: isSelectable,
      };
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

/** Filter shade rows down to the selected rows; rejects unknown keys or empty selection. */
export function selectReadyShades(
  ready: readonly IReadyShade[],
  previewRows: readonly IImportPreviewRow[],
  excludeKeys: readonly string[],
): IReadyShade[] {
  const selectedKeys = new Set(
    resolveImportSelection(previewRows, excludeKeys).map((row) => row.key),
  );
  return ready.filter((entry) => selectedKeys.has(shadeRowKey(entry.shade.rowNumbers[0] ?? 0)));
}
