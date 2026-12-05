import { readItemImportRows } from "../../src/import/itemImportRows";

/**
 * Spec 002 T070 (FR-011, research D12): the rows of an item file become families and variants;
 * every problem is reported with its row and column, nothing is guessed.
 */
const HEADER = [
  "Family",
  "Kind",
  "Brand",
  "Size",
  "Class",
  "Unit",
  "Price",
  "Opening stock",
  "HSN",
];

describe("readItemImportRows (spec 002 T070)", () => {
  it("groups rows into families with their attributes, units, prices and opening stock", () => {
    const read = readItemImportRows([
      HEADER,
      ["PVC Pipe", "", "Supreme", "1 in", "4 kg", "pcs", "120", "10", "3917"],
      ["PVC Pipe", "", "Supreme", "1 in", "6 kg", "pcs", "150.50", "", "3917"],
      ["Copper wire", "", "", "", "", "metre", "45", "180.5", ""],
    ]);

    expect(read.errors).toEqual([]);
    expect(read.families).toEqual([
      {
        name: "PVC Pipe",
        kind: "general",
        brandName: "Supreme",
        categoryName: null,
        axisKeys: ["size", "class"],
        rowNumbers: [2, 3],
        variants: [
          expect.objectContaining({
            axes: { size: "1 in", class: "4 kg" },
            baseUom: "pcs",
            allowDecimal: false,
            sellingPricePaise: 12_000,
            openingQtyMilli: 10_000,
            hsnCode: "3917",
          }),
          expect.objectContaining({
            axes: { size: "1 in", class: "6 kg" },
            sellingPricePaise: 15_050,
            openingQtyMilli: 0,
          }),
        ],
      },
      expect.objectContaining({
        name: "Copper wire",
        axisKeys: [],
        variants: [
          expect.objectContaining({
            axes: {},
            baseUom: "metre",
            allowDecimal: true,
            openingQtyMilli: 180_500,
            hsnCode: null,
          }),
        ],
      }),
    ]);
  });

  it("reports a missing unit, a bad HSN and a bad number with row and column", () => {
    const read = readItemImportRows([
      HEADER,
      ["Elbow", "", "", "1 in", "", "", "45", "", ""],
      ["Tee", "", "", "1 in", "", "pcs", "45", "", "391"],
      ["Bend", "", "", "1 in", "", "pcs", "forty", "", ""],
    ]);

    expect(read.errors).toEqual([
      { row: 2, column: "Unit", message: "Unit is required" },
      { row: 3, column: "HSN", message: "HSN must be 4, 6 or 8 digits" },
      { row: 4, column: "Price", message: "Price must be rupees, like 45 or 45.50" },
    ]);
    expect(read.families).toEqual([]);
  });

  it("reports a purchase price it cannot read, and keeps an empty one as none (FR-ITM-012)", () => {
    const read = readItemImportRows([
      ["Family", "Unit", "Price", "Purchase price"],
      ["Elbow", "pcs", "45", "forty"],
      ["Tee", "pcs", "45", "-1"],
      ["Bend", "pcs", "45", ""],
    ]);

    expect(read.errors).toEqual([
      {
        row: 2,
        column: "Purchase price",
        message: "Purchase price must be rupees, like 45 or 45.50",
      },
      {
        row: 3,
        column: "Purchase price",
        message: "Purchase price must be rupees, like 45 or 45.50",
      },
    ]);
    expect(read.families.map((family) => family.name)).toEqual(["Bend"]);
    expect(read.families[0]!.variants[0]!.purchasePricePaise).toBeNull();
  });

  it("lists units the shop does not have, once each", () => {
    const read = readItemImportRows(
      [
        HEADER,
        ["Rope", "", "", "", "", "coil", "90", "", ""],
        ["Twine", "", "", "", "", "coil", "40", "", ""],
      ],
      { knownUnits: ["pcs", "metre"] },
    );

    expect(read.missingUnits).toEqual(["coil"]);
    expect(read.errors.map((error) => [error.row, error.column])).toEqual([
      [2, "Unit"],
      [3, "Unit"],
    ]);
  });

  it("needs the paint fields for a thinner", () => {
    const read = readItemImportRows([
      ["Family", "Kind", "Unit", "Price", "Petroleum class", "Declared quantity", "Declared unit"],
      ["Thinner", "thinner_solvent", "pcs", "180", "", "", ""],
      ["Turpentine", "thinner_solvent", "pcs", "220", "B", "1", "litre"],
    ]);

    expect(read.errors).toEqual([
      {
        row: 2,
        column: "Petroleum class",
        message: "Petroleum class is required for paint, thinner and solvent items",
      },
      {
        row: 2,
        column: "Declared quantity",
        message: "Declared quantity is required for paint, thinner and solvent items",
      },
      {
        row: 2,
        column: "Declared unit",
        message: "Declared unit is required for paint, thinner and solvent items",
      },
    ]);
    expect(read.families[0]!.variants[0]).toMatchObject({
      petroleumClass: "B",
      declaredQtyMilli: 1_000,
      declaredUom: "litre",
      sealedPackOnly: false,
    });
  });

  it("needs the declared unit of a thinner even when its class and quantity are given (D10)", () => {
    const read = readItemImportRows([
      ["Family", "Kind", "Unit", "Price", "Petroleum class", "Declared quantity", "Declared unit"],
      ["Thinner", "thinner_solvent", "pcs", "180", "B", "1", ""],
    ]);

    expect(read.errors).toEqual([
      {
        row: 2,
        column: "Declared unit",
        message: "Declared unit is required for paint, thinner and solvent items",
      },
    ]);
    expect(read.families).toEqual([]);
  });

  it("reports a row whose kind differs from its family's first row, and leaves it out (D10)", () => {
    const read = readItemImportRows([
      [
        "Family",
        "Kind",
        "Size",
        "Unit",
        "Price",
        "Petroleum class",
        "Declared quantity",
        "Declared unit",
      ],
      ["Thinner", "thinner_solvent", "1 L", "pcs", "180", "B", "1", "litre"],
      ["Thinner", "general", "5 L", "pcs", "800", "", "", ""],
    ]);

    expect(read.errors).toEqual([
      { row: 3, column: "Kind", message: "Kind must be thinner_solvent, like row 2 of Thinner" },
    ]);
    expect(read.families[0]).toMatchObject({ kind: "thinner_solvent", rowNumbers: [2] });
  });

  it("keeps families apart when a name or brand holds the | character", () => {
    const read = readItemImportRows([
      ["Family", "Brand", "Unit", "Price"],
      ["Pipe|A", "B", "pcs", "10"],
      ["Pipe", "A|B", "pcs", "20"],
    ]);

    expect(read.families.map((family) => [family.name, family.brandName])).toEqual([
      ["Pipe|A", "B"],
      ["Pipe", "A|B"],
    ]);
  });

  it("orders a family's attributes as the file's columns are ordered", () => {
    const read = readItemImportRows([
      ["Family", "Class", "Size", "Unit", "Price"],
      ["PVC Pipe", "4 kg", "1 in", "pcs", "120"],
    ]);

    expect(read.families[0]!.axisKeys).toEqual(["class", "size"]);
  });

  it("reports a family, brand or category name longer than the catalogue keeps", () => {
    const read = readItemImportRows([
      ["Family", "Brand", "Category", "Unit", "Price"],
      ["F".repeat(121), "Supreme", "Pipes", "pcs", "10"],
      ["Elbow", "B".repeat(61), "C".repeat(81), "pcs", "10"],
      ["F".repeat(120), "B".repeat(60), "C".repeat(80), "pcs", "10"],
    ]);

    expect(read.errors).toEqual([
      { row: 2, column: "Family", message: "Family can be at most 120 characters" },
      { row: 3, column: "Brand", message: "Brand can be at most 60 characters" },
      { row: 3, column: "Category", message: "Category can be at most 80 characters" },
    ]);
    expect(read.families.map((family) => family.rowNumbers)).toEqual([[4]]);
  });

  it("refuses a file without the Family, Unit or Price column", () => {
    const read = readItemImportRows([
      ["Name", "Price"],
      ["Elbow", "45"],
    ]);

    expect(read.errors).toEqual([
      { row: 1, column: "Family", message: "The file needs a Family column" },
      { row: 1, column: "Unit", message: "The file needs a Unit column" },
    ]);
  });
});
