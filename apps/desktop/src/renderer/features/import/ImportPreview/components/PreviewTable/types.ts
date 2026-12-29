import type { IImportPreviewRow } from "@shopos/core";

export interface IPreviewTableProps {
  rows: readonly IImportPreviewRow[];
  rowsTotal: number;
  pageOffset: number;
  pageError?: string | null;
  isPreviewExpired?: boolean;
  isRowChecked: (row: IImportPreviewRow) => boolean;
  onToggleRow: (row: IImportPreviewRow) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  onPageChange: (nextOffset: number) => void;
  onReopenFile?: () => void;
}
