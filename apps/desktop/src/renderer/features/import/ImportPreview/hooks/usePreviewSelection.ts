import { useCallback, useEffect, useState } from "react";
import { IMPORT_PREVIEW_MAX_LIMIT, type IImportPreviewRow } from "@shopos/core";
import { call } from "../../../../shared/api/api";

export const PREVIEW_PAGE_SIZE = 50;

type BulkMode = "default" | "all" | "none";

function isRowChecked(
  row: IImportPreviewRow,
  bulkMode: BulkMode,
  overrides: ReadonlyMap<string, boolean>,
): boolean {
  if (!row.isSelectable) {
    return false;
  }
  const override = overrides.get(row.key);
  if (override !== undefined) {
    return override;
  }
  if (bulkMode === "all") {
    return true;
  }
  if (bulkMode === "none") {
    return false;
  }
  return row.startsTicked;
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
  pageOffset: number;
  pageRows: readonly IImportPreviewRow[];
  bulkMode: BulkMode;
  overrides: ReadonlyMap<string, boolean>;
}): Promise<string[]> {
  if (!params.hasTable || !params.previewId) return [];
  if (params.bulkMode === "all" && params.overrides.size === 0) return [];
  const fullRows =
    params.rowsTotal <= PREVIEW_PAGE_SIZE && params.pageOffset === 0
      ? params.pageRows
      : await fetchAllPreviewRows(params.previewId, params.rowsTotal);
  return fullRows
    .filter((row) => row.isSelectable && !isRowChecked(row, params.bulkMode, params.overrides))
    .map((row) => row.key);
}

function computeTickedCount(
  rowsTotal: number,
  pageRows: readonly IImportPreviewRow[],
  bulkMode: BulkMode,
  overrides: ReadonlyMap<string, boolean>,
): number {
  const selectableInPage = pageRows.filter((row) => row.isSelectable);
  if (rowsTotal <= PREVIEW_PAGE_SIZE) {
    return selectableInPage.filter((row) => isRowChecked(row, bulkMode, overrides)).length;
  }
  return estimateSelectedCount(rowsTotal, selectableInPage, bulkMode, overrides);
}

function usePreviewPaging(previewId: string | null, firstRows?: readonly IImportPreviewRow[]) {
  const [pageOffset, setPageOffset] = useState(0);
  const [pageRows, setPageRows] = useState<IImportPreviewRow[]>([...(firstRows ?? [])]);
  useEffect(() => {
    setPageOffset(0);
    setPageRows([...(firstRows ?? [])]);
  }, [previewId, firstRows]);
  const goToOffset = useCallback(
    async (nextOffset: number) => {
      if (!previewId) return;
      const page = await call("import.preview.rows", {
        previewId,
        offset: nextOffset,
        limit: PREVIEW_PAGE_SIZE,
      });
      setPageOffset(nextOffset);
      setPageRows(page.rows);
    },
    [previewId],
  );
  return { pageOffset, pageRows, goToOffset };
}

/** Whole-file checkbox selection and paging over import preview rows (spec 020 M5, research D9). */
export function usePreviewSelection(
  previewId: string | null,
  firstRows?: readonly IImportPreviewRow[],
  rowsTotal?: number,
) {
  const hasTable = Boolean(previewId && firstRows !== undefined && rowsTotal !== undefined);
  const total = rowsTotal ?? 0;
  const { pageOffset, pageRows, goToOffset } = usePreviewPaging(previewId, firstRows);
  const [bulkMode, setBulkMode] = useState<BulkMode>("default");
  const [overrides, setOverrides] = useState<Map<string, boolean>>(() => new Map());

  useEffect(() => {
    setBulkMode("default");
    setOverrides(new Map());
  }, [previewId, firstRows]);

  const toggleRow = (row: IImportPreviewRow) => {
    if (!row.isSelectable) return;
    setOverrides((prev) => new Map(prev).set(row.key, !isRowChecked(row, bulkMode, prev)));
  };
  const selectAll = () => {
    setBulkMode("all");
    setOverrides(new Map());
  };
  const clearAll = () => {
    setBulkMode("none");
    setOverrides(new Map());
  };
  const checkedInPage = (row: IImportPreviewRow) => isRowChecked(row, bulkMode, overrides);
  const resolveExcludeKeys = () =>
    resolveExcludedRowKeys({
      previewId,
      hasTable,
      rowsTotal: total,
      pageOffset,
      pageRows,
      bulkMode,
      overrides,
    });
  const tickedCount = computeTickedCount(total, pageRows, bulkMode, overrides);
  return {
    hasTable,
    pageRows,
    pageOffset,
    rowsTotal: total,
    tickedCount,
    isRowChecked: checkedInPage,
    toggleRow,
    selectAll,
    clearAll,
    goToOffset,
    resolveExcludeKeys,
  };
}

function estimateSelectedCount(
  rowsTotal: number,
  selectablePage: readonly IImportPreviewRow[],
  bulkMode: BulkMode,
  overrides: ReadonlyMap<string, boolean>,
): number {
  if (bulkMode === "none") {
    return [...overrides.values()].filter(Boolean).length;
  }
  if (bulkMode === "all") {
    const unchecked = [...overrides.values()].filter((checked) => !checked).length;
    return Math.max(0, rowsTotal - unchecked);
  }
  const tickedInPage = selectablePage.filter((row) => row.startsTicked).length;
  const extraUnloaded = Math.max(0, rowsTotal - PREVIEW_PAGE_SIZE);
  let delta = 0;
  overrides.forEach((checked) => {
    delta += checked ? 1 : -1;
  });
  return Math.max(0, tickedInPage + extraUnloaded + delta);
}
