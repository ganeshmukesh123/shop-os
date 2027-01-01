import { z } from "zod";
import type { IImportError } from "./importColumns";
import type { IDuplicateGroup } from "./importDuplicates";
import type { ImportPreviewRowResult } from "./importSelection";

export const IMPORT_PREVIEW_MAX_LIMIT = 200;

/** import.items.* and import.shades.* (spec 002 contracts T078, widened by spec 020 T012). */
export const importPreviewInput = z.object({
  filePath: z.string().min(1).max(1000),
  /** Reserved for a Tally column map (OI-3); our own template needs none */
  mapping: z.record(z.string(), z.string()).optional(),
});
export type ImportPreviewInput = z.infer<typeof importPreviewInput>;

export const importPreviewRowsInput = z.object({
  previewId: z.string().min(1),
  offset: z.number().int().min(0),
  limit: z.number().int().min(1).max(IMPORT_PREVIEW_MAX_LIMIT),
});
export type ImportPreviewRowsInput = z.infer<typeof importPreviewRowsInput>;

export const importCommitInput = z.object({
  previewId: z.string().min(1),
  /** Save the good rows and leave out the ones with errors (otherwise PREVIEW_HAS_ERRORS) */
  excludeErrorRows: z.boolean().optional(),
  /** Spec 020: row keys left unticked by the user in the import preview table */
  excludeKeys: z.array(z.string().min(1)).optional(),
});
export type ImportCommitInput = z.infer<typeof importCommitInput>;

export interface IImportPreviewRow {
  key: string;
  rowNumber: number;
  label: string;
  secondaryLabel?: string | null;
  result: ImportPreviewRowResult;
  isSelectable: boolean;
  startsTicked: boolean;
}

/** What an item file would do, before anything is saved (contracts import.items.preview). */
export interface IItemImportPreview {
  previewId: string;
  rowsOk: number;
  errors: IImportError[];
  duplicateGroups: IDuplicateGroup[];
  missingUnits: string[];
  /** Rows of items the shop already has (same family and attribute values): not saved again */
  alreadyInShop: number[];
  /** Spec 020: total previewable non-error rows, exact selection counts and first page */
  rowsTotal?: number;
  selectableCount?: number;
  defaultSelectedCount?: number;
  firstRows?: IImportPreviewRow[];
}

export interface IShadeImportPreview {
  previewId: string;
  shadesOk: number;
  formulasOk: number;
  errors: IImportError[];
  /** OD-6, matched on brand + shade code: cans whose mix is the same, and skipped */
  unchanged: number;
  /** Cans of shades the shop has whose mix changed: saved as the next version */
  newVersions: number;
  newShades: number;
  /** Spec 020: total previewable non-error rows, exact selection counts and first page */
  rowsTotal?: number;
  selectableCount?: number;
  defaultSelectedCount?: number;
  firstRows?: IImportPreviewRow[];
}

/** How long a preview waits for its commit (T076). */
export const PREVIEW_LIFETIME_MS = 30 * 60 * 1000;
