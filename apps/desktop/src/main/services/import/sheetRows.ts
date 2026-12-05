import * as XLSX from "xlsx";

const READ_OPTIONS = { cellFormula: false, cellHTML: false, cellStyles: false } as const;

/**
 * An .xlsx file is a zip ("PK"); an .xls starts D0 CF, or for Excel 2 to 4 with a BIFF start
 * record (09 then 00 to 08). Anything else is read as text.
 */
const isWorkbook = (bytes: Uint8Array) =>
  (bytes[0] === 0x50 && bytes[1] === 0x4b) ||
  (bytes[0] === 0xd0 && bytes[1] === 0xcf) ||
  (bytes[0] === 0x09 && (bytes[1] ?? 0xff) <= 0x08);

/** A CSV as UTF-8 text, without the byte-order mark Excel puts first. */
const BYTE_ORDER_MARK = 0xfeff;
const csvText = (bytes: Uint8Array) => {
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  return text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text;
};

/**
 * The first sheet of an item or shade file, XLSX or CSV, as rows of text (spec 002 T076, OD-2:
 * SheetJS CE, approved by the owner). Cells come back as shown in the sheet ("45.5"), empty cells
 * as "". Formulas are never evaluated: only the value saved in the file is read. A CSV is decoded
 * as UTF-8 here, so Hindi names survive.
 */
export function readSheetRows(bytes: Uint8Array): string[][] {
  if (bytes.length === 0) return [];
  const workbook = isWorkbook(bytes)
    ? XLSX.read(bytes, { ...READ_OPTIONS, type: "array" })
    : XLSX.read(csvText(bytes), { ...READ_OPTIONS, type: "string" });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = firstSheetName ? workbook.Sheets[firstSheetName] : undefined;
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: false,
  });
  return rows.map((row) => row.map((cell) => String(cell ?? "")));
}
