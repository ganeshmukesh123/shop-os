import * as XLSX from "xlsx";
import { readSheetRows } from "./sheetRows";

/**
 * Spec 002 T076 (OD-2, SheetJS CE approved by the owner): an item or shade file, XLSX or CSV,
 * read as rows of text. The import rules (core) then check every cell.
 */
function xlsxBytes(rows: unknown[][]): Uint8Array {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Items");
  return new Uint8Array(XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}

describe("readSheetRows (spec 002 T076)", () => {
  it("reads the first sheet of an .xlsx file as text, numbers as typed", () => {
    const rows = readSheetRows(
      xlsxBytes([
        ["Name", "Unit", "Price"],
        ["PVC Pipe 1 in", "pcs", 120],
        ["Copper wire", "metre", 45.5],
      ]),
    );

    expect(rows).toEqual([
      ["Name", "Unit", "Price"],
      ["PVC Pipe 1 in", "pcs", "120"],
      ["Copper wire", "metre", "45.5"],
    ]);
  });

  it("reads a CSV with a quoted comma and Hindi text, keeping empty cells", () => {
    const csv = 'Name,Hindi name,Price\n"Elbow, 1 in",कोहनी,45\nTape,,20\n';

    expect(readSheetRows(new TextEncoder().encode(csv))).toEqual([
      ["Name", "Hindi name", "Price"],
      ["Elbow, 1 in", "कोहनी", "45"],
      ["Tape", "", "20"],
    ]);
  });

  it("keeps a formula's saved value, never the formula", () => {
    const sheet = XLSX.utils.aoa_to_sheet([["Price"], [10]]);
    // SheetJS's own cell format: t (type), f (formula), v (saved value)
    // eslint-disable-next-line id-length
    sheet.A3 = { t: "n", f: "A2*2", v: 20 };
    sheet["!ref"] = "A1:A3";
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Items");
    const bytes = new Uint8Array(
      XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer,
    );

    expect(readSheetRows(bytes)).toEqual([["Price"], ["10"], ["20"]]);
  });

  it("reads an old Excel .xls workbook (it starts D0 CF), not as text", () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Name"], ["Tape"]]), "Items");
    const bytes = new Uint8Array(
      XLSX.write(workbook, { type: "array", bookType: "biff8" }) as ArrayBuffer,
    );

    expect([bytes[0], bytes[1]]).toEqual([0xd0, 0xcf]);
    expect(readSheetRows(bytes)).toEqual([["Name"], ["Tape"]]);
  });

  it("drops the byte-order mark Excel puts at the start of a saved CSV", () => {
    const csv = "\uFEFFName,Price\nTape,20\n";

    expect(readSheetRows(new TextEncoder().encode(csv))).toEqual([
      ["Name", "Price"],
      ["Tape", "20"],
    ]);
  });

  it("reads a CSV that starts with P as text: only PK is a zip", () => {
    const csv = "Pipe,Price\nPVC Pipe 1 in,120\n";

    expect(readSheetRows(new TextEncoder().encode(csv))).toEqual([
      ["Pipe", "Price"],
      ["PVC Pipe 1 in", "120"],
    ]);
  });

  it("reads an old Excel 2 .xls file (BIFF) as a workbook, not as text", () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet([
        ["Family", "Price"],
        ["Elbow", 45.5],
      ]),
      "Items",
    );
    const bytes = new Uint8Array(
      XLSX.write(workbook, { type: "array", bookType: "biff2" }) as ArrayBuffer,
    );

    expect(readSheetRows(bytes)).toEqual([
      ["Family", "Price"],
      ["Elbow", "45.5"],
    ]);
  });

  it("gives no rows for an empty file", () => {
    expect(readSheetRows(new Uint8Array())).toEqual([]);
  });
});
