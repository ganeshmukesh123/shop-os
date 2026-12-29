import { CoreError } from "../errors";

export const IMPORT_PREVIEW_RESULTS = [
  "new",
  "new_version",
  "unchanged",
  "possible_duplicate",
] as const;

export type ImportPreviewRowResult = (typeof IMPORT_PREVIEW_RESULTS)[number];

export interface IImportSelectableRow {
  key: string;
  isSelectable: boolean;
  startsTicked: boolean;
}

/**
 * Resolve the rows to save from an import preview given the unticked keys (`excludeKeys`).
 * Unknown or non-selectable excluded keys fail with INVALID_SELECTION; zero remaining rows fail
 * with NOTHING_SELECTED (spec 020 research D9, contracts/ipc-commands.md).
 */
export function resolveImportSelection<Row extends IImportSelectableRow>(
  rows: readonly Row[],
  excludeKeys?: readonly string[],
): Row[] {
  const selectableRows = rows.filter((row) => row.isSelectable);
  const selectableKeySet = new Set(selectableRows.map((row) => row.key));
  const excludedKeySet = new Set(excludeKeys ?? []);

  for (const excludedKey of excludedKeySet) {
    const isUnknownKey = !selectableKeySet.has(excludedKey);
    if (isUnknownKey) {
      throw new CoreError(
        "INVALID_SELECTION",
        "Selection contains an unknown or non-selectable row",
      );
    }
  }

  const selectedRows = selectableRows.filter((row) => !excludedKeySet.has(row.key));
  const hasNoSelectedRows = selectedRows.length === 0;
  if (hasNoSelectedRows) {
    throw new CoreError("NOTHING_SELECTED", "Select at least one row to save");
  }
  return selectedRows;
}
