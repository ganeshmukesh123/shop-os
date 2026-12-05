import { readShadeImportRows } from "../../src/import/shadeImportRows";

/**
 * Spec 002 T071 (FR-013): a shade card file, one row per colorant of a formula, becomes shades
 * with a formula per base type and pack; problems are reported by row and column.
 */
const HEADER = ["Shade code", "Shade name", "Brand", "Base type", "Pack", "Colorant", "ml"];
const KNOWN = { knownColorants: ["Blue", "Black", "Red"] };

describe("readShadeImportRows (spec 002 T071)", () => {
  it("groups colorant rows into shades and formulas per base type and pack", () => {
    const read = readShadeImportRows(
      [
        HEADER,
        ["SB-01", "Sky Blue", "Royale", "Pastel", "4 L", "Blue", "12.5"],
        ["SB-01", "Sky Blue", "Royale", "Pastel", "4 L", "Black", "0.75"],
        ["SB-01", "Sky Blue", "Royale", "Pastel", "1 L", "Blue", "3.25"],
        ["RR-02", "Rose", "Royale", "Pastel", "4 L", "Red", "8"],
      ],
      KNOWN,
    );

    expect(read.errors).toEqual([]);
    expect(read.shades).toEqual([
      {
        shadeCode: "SB-01",
        shadeName: "Sky Blue",
        brandName: "Royale",
        rowNumbers: [2, 3, 4],
        formulas: [
          {
            rowNumber: 2,
            baseType: "Pastel",
            packSize: "4 L",
            lines: [
              { colorantName: "Blue", qtyMilli: 12_500 },
              { colorantName: "Black", qtyMilli: 750 },
            ],
          },
          {
            rowNumber: 4,
            baseType: "Pastel",
            packSize: "1 L",
            lines: [{ colorantName: "Blue", qtyMilli: 3_250 }],
          },
        ],
      },
      expect.objectContaining({
        shadeCode: "RR-02",
        formulas: [expect.objectContaining({ lines: [{ colorantName: "Red", qtyMilli: 8_000 }] })],
      }),
    ]);
  });

  it("reports an unknown colorant and an amount that is not above 0, and leaves out that shade", () => {
    const read = readShadeImportRows(
      [
        HEADER,
        ["SB-01", "Sky Blue", "Royale", "Pastel", "4 L", "Bleu", "12.5"],
        ["SB-01", "Sky Blue", "Royale", "Pastel", "4 L", "Black", "0"],
        ["SB-01", "Sky Blue", "Royale", "Pastel", "1 L", "Blue", "3.25"],
        ["RR-02", "Rose", "Royale", "Pastel", "4 L", "Red", "8"],
      ],
      KNOWN,
    );

    expect(read.errors).toEqual([
      {
        row: 2,
        column: "Colorant",
        message: 'Colorant "Bleu" is not one of the shop\'s colorants',
      },
      { row: 3, column: "ml", message: "ml must be more than 0, like 12.5" },
    ]);
    expect(read.shades.map((shade) => shade.shadeCode)).toEqual(["RR-02"]);
  });

  it("keeps the same shade code of two brands as two shades (unique per brand)", () => {
    const read = readShadeImportRows(
      [
        HEADER,
        ["SB-01", "Sky Blue", "Royale", "Pastel", "4 L", "Blue", "12.5"],
        ["SB-01", "Sea Breeze", "Apex", "Pastel", "4 L", "Blue", "9"],
        ["SB-01", "Sea Breeze", "Apex", "Pastel", "4 L", "Red", "0"],
      ],
      KNOWN,
    );

    expect(read.errors.map((error) => error.row)).toEqual([4]);
    expect(read.shades).toEqual([
      expect.objectContaining({ shadeCode: "SB-01", brandName: "Royale", rowNumbers: [2] }),
    ]);
  });

  it("keeps two formulas apart when a base type or pack holds the | character", () => {
    const read = readShadeImportRows(
      [
        HEADER,
        ["SB-01", "Sky Blue", "Royale", "A|B", "C", "Blue", "1"],
        ["SB-01", "Sky Blue", "Royale", "A", "B|C", "Blue", "2"],
      ],
      KNOWN,
    );

    expect(read.shades[0]!.formulas.map(({ baseType, packSize }) => [baseType, packSize])).toEqual([
      ["A|B", "C"],
      ["A", "B|C"],
    ]);
  });

  it("needs a code, a name, a base type and a pack on every row", () => {
    const read = readShadeImportRows([HEADER, ["", "Sky Blue", "", "", "4 L", "Blue", "1"]], KNOWN);

    expect(read.errors.map((error) => error.column)).toEqual(["Shade code", "Base type"]);
  });

  it("refuses a file without its columns", () => {
    expect(
      readShadeImportRows([["Shade", "ml"]], KNOWN).errors.map((error) => error.column),
    ).toEqual(["Shade code", "Shade name", "Base type", "Pack", "Colorant"]);
  });
});
