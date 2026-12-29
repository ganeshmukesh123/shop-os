import { mapItemColumns } from "../../src/import/importColumns";
import { readItemImportRows } from "../../src/import/itemImportRows";

/**
 * Spec 002 T076 (research OI-3, market-default Q1): TallyPrime Stock Item Excel/CSV header
 * aliases map onto the Shop OS item columns without breaking the canonical template.
 */
describe("TallyPrime header aliases in mapItemColumns and readItemImportRows (spec 002 T076)", () => {
  it("reads a TallyPrime Stock Item export using standard Tally column headers", () => {
    const read = readItemImportRows([
      [
        "Stock Item",
        "Under",
        "Units",
        "HSN/SAC",
        "Opening Balance",
        "Standard Cost",
        "Standard Selling Price",
      ],
      ["PVC Pipe 1in 4kg", "PVC Pipes", "pcs", "3917", "12", "180.50", "240"],
    ]);

    expect(read.errors).toEqual([]);
    expect(read.families).toEqual([
      {
        name: "PVC Pipe 1in 4kg",
        kind: "general",
        brandName: null,
        categoryName: "PVC Pipes",
        axisKeys: [],
        rowNumbers: [2],
        variants: [
          expect.objectContaining({
            baseUom: "pcs",
            hsnCode: "3917",
            openingQtyMilli: 12_000,
            purchasePricePaise: 18_050,
            sellingPricePaise: 24_000,
          }),
        ],
      },
    ]);
  });

  it("maps alternate Tally headers ignoring case and surrounding spaces", () => {
    const columns = mapItemColumns([
      "  stock item name ",
      "stock group",
      "Base Units",
      "Rate",
      "Opening Rate",
      "Opening Qty",
      "HSN Code",
    ]);

    expect(columns.errors).toEqual([]);
    expect(columns.indexOf).toEqual({
      family: 0,
      category: 1,
      unit: 2,
      price: 3,
      purchasePrice: 4,
      opening: 5,
      hsn: 6,
    });
  });

  it("prefers canonical Shop OS headers over Tally aliases when both appear", () => {
    const columns = mapItemColumns(["Stock Item", "Family", "Units", "Unit", "Rate", "Price"]);

    expect(columns.errors).toEqual([]);
    expect(columns.indexOf).toEqual({
      family: 1,
      unit: 3,
      price: 5,
    });
  });

  it("accepts Name as Family when other Tally headers identify the export, keeping Family precedence", () => {
    const read = readItemImportRows([
      ["Name", "Units", "Rate"],
      ["Valve", "pcs", "50"],
    ]);

    expect(read.errors).toEqual([]);
    expect(read.families[0]).toMatchObject({
      name: "Valve",
      variants: [expect.objectContaining({ baseUom: "pcs", sellingPricePaise: 5_000 })],
    });

    const withCanonical = mapItemColumns(["Name", "Family", "Units", "Rate"]);
    expect(withCanonical.indexOf.family).toBe(1);
  });
});
