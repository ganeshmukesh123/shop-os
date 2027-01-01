import { createHash } from "node:crypto";
import { CoreError } from "@shopos/core";
import { MAX_IMPORT_FILE_BYTES } from "./constants";
import { readSheetRows } from "./sheetRows";

/** The file kinds an import reads (OD-2: SheetJS CE reads .xlsx and .xls; CSV as well). */
const SHEET_EXTENSIONS = [".csv", ".xlsx", ".xls"];

const MAX_MEGABYTES = MAX_IMPORT_FILE_BYTES / (1024 * 1024);

/** SHA-256 hex digest of an import source file's raw bytes (FR-014). */
export function fingerprintBytes(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function readBytes(filePath: string, readFile: (filePath: string) => Uint8Array): Uint8Array {
  try {
    return readFile(filePath);
  } catch {
    throw new CoreError("UNREADABLE_FILE", "This file could not be read. Is it open elsewhere?");
  }
}

/**
 * A file's rows and byte fingerprint, or UNSUPPORTED_FORMAT for another kind, FILE_TOO_LARGE
 * over the size limit (checked before parsing, research OI-8) and UNREADABLE_FILE when it fails.
 */
export function readImportFileWithFingerprint(
  filePath: string,
  readFile: (filePath: string) => Uint8Array,
): { rows: string[][]; sourceFingerprint: string } {
  const lowerPath = filePath.toLowerCase();
  if (!SHEET_EXTENSIONS.some((extension) => lowerPath.endsWith(extension))) {
    throw new CoreError("UNSUPPORTED_FORMAT", "Choose a .csv, .xlsx or .xls file");
  }
  const bytes = readBytes(filePath, readFile);
  if (bytes.length > MAX_IMPORT_FILE_BYTES) {
    throw new CoreError(
      "FILE_TOO_LARGE",
      `This file is over ${MAX_MEGABYTES} MB. Split it into smaller files and import each one`,
    );
  }
  try {
    return { rows: readSheetRows(bytes), sourceFingerprint: fingerprintBytes(bytes) };
  } catch {
    throw new CoreError("UNREADABLE_FILE", "This file could not be read. Is it open elsewhere?");
  }
}

/** A file's parsed rows; throws the same CoreError codes as readImportFileWithFingerprint. */
export function readImportFile(
  filePath: string,
  readFile: (filePath: string) => Uint8Array,
): string[][] {
  return readImportFileWithFingerprint(filePath, readFile).rows;
}
