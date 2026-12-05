import { CoreError } from "@shopos/core";
import { readSheetRows } from "./sheetRows";

/** The file kinds an import reads (OD-2: SheetJS CE reads .xlsx and .xls; CSV as well). */
const SHEET_EXTENSIONS = [".csv", ".xlsx", ".xls"];

/** A file's rows, or UNSUPPORTED_FORMAT for another kind and UNREADABLE_FILE when it fails. */
export function readImportFile(
  filePath: string,
  readFile: (filePath: string) => Uint8Array,
): string[][] {
  const lowerPath = filePath.toLowerCase();
  if (!SHEET_EXTENSIONS.some((extension) => lowerPath.endsWith(extension))) {
    throw new CoreError("UNSUPPORTED_FORMAT", "Choose a .csv, .xlsx or .xls file");
  }
  try {
    return readSheetRows(readFile(filePath));
  } catch {
    throw new CoreError("UNREADABLE_FILE", "This file could not be read. Is it open elsewhere?");
  }
}
