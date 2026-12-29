import { readShadeImportRows } from "../../src/import/shadeImportRows";

/**
 * Spec 002 FR-013, PRD FR-ITM-012: a shade cell the library cannot keep (tint_shade code 1 to 20
 * and name 1 to 60 characters) or a colorant listed twice in one formula
 * (tint_formula_line_colorant_uq) is reported in the preview, not found by the commit.
 */
const HEADER = ["Shade code", "Shade name", "Brand", "Base type", "Pack", "Colorant", "ml"];
const KNOWN = { knownColorants: ["Blue", "Black"] };

describe("readShadeImportRows limits (spec 002 FR-013)", () => {
  it("reports a shade code over 20 and a shade name over 60 characters", () => {
    const read = readShadeImportRows(
      [
        HEADER,
        ["SB-01-ROYALE-PASTEL-X", "Sky Blue", "Royale", "Pastel", "4 L", "Blue", "12.5"],
        ["RR-02", "Rose ".repeat(13), "Royale", "Pastel", "4 L", "Blue", "8"],
      ],
      KNOWN,
    );

    expect(read.shades).toEqual([]);
    expect(read.errors).toEqual([
      { row: 2, column: "Shade code", message: "Shade code can be at most 20 characters" },
      { row: 3, column: "Shade name", message: "Shade name can be at most 60 characters" },
    ]);
  });

  it("reports a shade code whose canonical uppercased form exceeds 20 characters (e.g. ß -> SS)", () => {
    const read = readShadeImportRows(
      [
        HEADER,
        ["1234567890123456789ß", "German Eszett", "Royale", "Pastel", "4 L", "Blue", "12.5"],
        ["SB-01", "Sky Blue", "Royale", "Pastel", "4 L", "Blue", "8"],
      ],
      KNOWN,
    );

    expect(read.errors).toEqual([
      { row: 2, column: "Shade code", message: "Shade code can be at most 20 characters" },
    ]);
    expect(read.shades.map((shade) => shade.shadeCode)).toEqual(["SB-01"]);
  });

  it("reports a colorant listed twice in one formula and leaves out that shade", () => {
    const read = readShadeImportRows(
      [
        HEADER,
        ["SB-01", "Sky Blue", "Royale", "Pastel", "4 L", "Blue", "12.5"],
        ["SB-01", "Sky Blue", "Royale", "Pastel", "4 L", "Blue", "1"],
        ["SB-01", "Sky Blue", "Royale", "Pastel", "1 L", "Blue", "3.25"],
      ],
      KNOWN,
    );

    expect(read.shades).toEqual([]);
    expect(read.errors).toEqual([
      {
        row: 3,
        column: "Colorant",
        message: 'Colorant "Blue" is already in this formula, on row 2. List it once',
      },
    ]);
  });
});
