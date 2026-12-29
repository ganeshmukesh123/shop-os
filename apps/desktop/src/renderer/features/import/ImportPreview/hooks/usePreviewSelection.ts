import { useEffect, useState } from "react";
import { IMPORT_PREVIEW_MAX_LIMIT, type IImportPreviewRow } from "@shopos/core";
import { call } from "../../../../shared/api/api";
import { PREVIEW_PAGE_SIZE, usePreviewPaging } from "./usePreviewPaging";

export { PREVIEW_PAGE_SIZE };

export interface IPreviewSelectionInput {
  previewId: string | null;
  firstRows?: readonly IImportPreviewRow[];
  rowsTotal?: number;
  selectableCount?: number;
  defaultSelectedCount?: number;
}

type BulkMode = "default" | "all" | "none";

function baseCheckedForRow(row: IImportPreviewRow, bulkMode: BulkMode): boolean {
  if (!row.isSelectable) {
    return false;
  }
  if (bulkMode === "all") {
    return true;
  }
  if (bulkMode === "none") {
    return false;
  }
  return row.startsTicked;
}

function isRowChecked(
  row: IImportPreviewRow,
  bulkMode: BulkMode,
  overrides: ReadonlyMap<string, boolean>,
): boolean {
  if (!row.isSelectable) {
    return false;
  }
  const override = overrides.get(row.key);
  return override !== undefined ? override : baseCheckedForRow(row, bulkMode);
}

function applyRowToggle(
  previous: ReadonlyMap<string, boolean>,
  row: IImportPreviewRow,
  bulkMode: BulkMode,
): Map<string, boolean> {
  const baseChecked = baseCheckedForRow(row, bulkMode);
  const currentChecked = previous.get(row.key) ?? baseChecked;
  const nextChecked = !currentChecked;
  const next = new Map(previous);
  if (nextChecked === baseChecked) {
    next.delete(row.key);
  } else {
    next.set(row.key, nextChecked);
  }
  return next;
}

function baseCountForMode(
  bulkMode: BulkMode,
  selectableTotal: number,
  defaultTickedTotal: number,
): number {
  if (bulkMode === "all") {
    return selectableTotal;
  }
  if (bulkMode === "none") {
    return 0;
  }
  return defaultTickedTotal;
}

function computeTickedCount(
  totals: ReturnType<typeof resolveTotals>,
  modeState: ISelectionModeState,
): number {
  let delta = 0;
  modeState.overrides.forEach((isChecked) => {
    delta += isChecked ? 1 : -1;
  });
  const baseCount = baseCountForMode(
    modeState.bulkMode,
    totals.selectableTotal,
    totals.defaultTickedTotal,
  );
  return Math.max(0, baseCount + delta);
}

async function fetchAllPreviewRows(previewId: string, total: number): Promise<IImportPreviewRow[]> {
  const allRows: IImportPreviewRow[] = [];
  for (let offset = 0; offset < total; offset += IMPORT_PREVIEW_MAX_LIMIT) {
    const page = await call("import.preview.rows", {
      previewId,
      offset,
      limit: IMPORT_PREVIEW_MAX_LIMIT,
    });
    allRows.push(...page.rows);
  }
  return allRows;
}

async function resolveExcludedRowKeys(params: {
  previewId: string | null;
  hasTable: boolean;
  rowsTotal: number;
  hasAllDefaultTicked: boolean;
  firstRows: readonly IImportPreviewRow[];
  bulkMode: BulkMode;
  overrides: ReadonlyMap<string, boolean>;
}): Promise<string[]> {
  if (!params.hasTable || !params.previewId) {
    return [];
  }
  const canResolveFromOverrides =
    params.bulkMode === "all" || (params.bulkMode === "default" && params.hasAllDefaultTicked);
  if (canResolveFromOverrides) {
    return [...params.overrides.keys()];
  }
  const fullRows =
    params.rowsTotal <= PREVIEW_PAGE_SIZE
      ? params.firstRows
      : await fetchAllPreviewRows(params.previewId, params.rowsTotal);
  return fullRows
    .filter((row) => row.isSelectable && !isRowChecked(row, params.bulkMode, params.overrides))
    .map((row) => row.key);
}

function resolveTotals(input: IPreviewSelectionInput) {
  const initialRows = input.firstRows ?? [];
  const selectableTotal =
    input.selectableCount ?? initialRows.filter((row) => row.isSelectable).length;
  const defaultTickedTotal =
    input.defaultSelectedCount ??
    initialRows.filter((row) => row.isSelectable && row.startsTicked).length;
  const hasExactTotals =
    input.selectableCount !== undefined && input.defaultSelectedCount !== undefined;
  return {
    initialRows,
    selectableTotal,
    defaultTickedTotal,
    hasAllDefaultTicked: hasExactTotals && defaultTickedTotal === selectableTotal,
  };
}

interface ISelectionModeState {
  bulkMode: BulkMode;
  overrides: Map<string, boolean>;
}

const DEFAULT_SELECTION_STATE = (): ISelectionModeState => ({
  bulkMode: "default",
  overrides: new Map(),
});

function toggleSelectionState(
  previous: ISelectionModeState,
  row: IImportPreviewRow,
): ISelectionModeState {
  return {
    bulkMode: previous.bulkMode,
    overrides: applyRowToggle(previous.overrides, row, previous.bulkMode),
  };
}

/** Whole-file checkbox selection and paging over import preview rows (spec 020 M5, research D9). */
export function usePreviewSelection(input: IPreviewSelectionInput) {
  const { previewId, firstRows, rowsTotal } = input;
  const hasTable = Boolean(previewId && firstRows !== undefined && rowsTotal !== undefined);
  const total = rowsTotal ?? 0;
  const totals = resolveTotals(input);
  const paging = usePreviewPaging(previewId, firstRows);
  const [modeState, setModeState] = useState<ISelectionModeState>(DEFAULT_SELECTION_STATE);

  useEffect(() => setModeState(DEFAULT_SELECTION_STATE()), [previewId]);

  const toggleRow = (row: IImportPreviewRow) => {
    if (!row.isSelectable) return;
    setModeState((previous) => toggleSelectionState(previous, row));
  };
  const selectAll = () => setModeState({ bulkMode: "all", overrides: new Map() });
  const clearAll = () => setModeState({ bulkMode: "none", overrides: new Map() });
  const resolveExcludeKeys = () =>
    resolveExcludedRowKeys({
      previewId,
      hasTable,
      rowsTotal: total,
      hasAllDefaultTicked: totals.hasAllDefaultTicked,
      firstRows: totals.initialRows,
      ...modeState,
    });
  return {
    hasTable,
    ...paging,
    rowsTotal: total,
    tickedCount: computeTickedCount(totals, modeState),
    isRowChecked: (row: IImportPreviewRow) =>
      isRowChecked(row, modeState.bulkMode, modeState.overrides),
    toggleRow,
    selectAll,
    clearAll,
    resolveExcludeKeys,
  };
}
