import type { IImportShade } from "../../src/import/shadeImportRows";
import { mergeShadesByBrand } from "../../src/import/shadeBrandMerge";

/**
 * Owner decision 3A (spec 002 FR-013): a shade code is one shade per brand, so Asian Paints 7974
 * with formulas for both Royale and Apcolite is ONE shade with a formula per base can.
 */
const shadeOf = (product: string, shadeName: string, firstRow: number): IImportShade => ({
  shadeCode: "7974",
  shadeName,
  brandName: product,
  rowNumbers: [firstRow],
  formulas: [{ rowNumber: firstRow, baseType: "Pastel", packSize: "4 L", lines: [] }],
});

describe("mergeShadesByBrand (owner decision 3A)", () => {
  it("makes one shade of a brand's code across two products, with both products' formulas", () => {
    const merged = mergeShadesByBrand([
      { brandId: "asian-paints", shade: shadeOf("Royale", "Sky Blue", 2), formulas: ["royale-4l"] },
      { brandId: "berger", shade: shadeOf("Silk", "Sea Breeze", 3), formulas: ["silk-4l"] },
      { brandId: "asian-paints", shade: shadeOf("Apcolite", "Sky Blue", 4), formulas: ["apco-4l"] },
    ]);

    expect(merged.errors).toEqual([]);
    expect(merged.shades).toEqual([
      {
        brandId: "asian-paints",
        shade: expect.objectContaining({ shadeName: "Sky Blue", rowNumbers: [2, 4] }),
        formulas: ["royale-4l", "apco-4l"],
      },
      { brandId: "berger", shade: shadeOf("Silk", "Sea Breeze", 3), formulas: ["silk-4l"] },
    ]);
  });

  it("reports a code the brand's products name differently and keeps neither, never guessing", () => {
    const merged = mergeShadesByBrand([
      { brandId: "asian-paints", shade: shadeOf("Royale", "Sky Blue", 2), formulas: ["royale-4l"] },
      { brandId: "asian-paints", shade: shadeOf("Apcolite", "Sea Blue", 4), formulas: ["apco-4l"] },
    ]);

    expect(merged.shades).toEqual([]);
    expect(merged.errors).toEqual([
      {
        row: 4,
        column: "Shade name",
        message: 'Shade 7974 is "Sky Blue" on row 2. Give the shade one name',
      },
    ]);
  });

  it("merges shade codes that differ only in case or whitespace under the same brand", () => {
    const merged = mergeShadesByBrand([
      {
        brandId: "asian-paints",
        shade: { ...shadeOf("Royale", "Sky Blue", 2), shadeCode: "ab12" },
        formulas: ["royale-4l"],
      },
      {
        brandId: "asian-paints",
        shade: { ...shadeOf("Apcolite", "Sky Blue", 4), shadeCode: " AB12 " },
        formulas: ["apco-4l"],
      },
    ]);

    expect(merged.errors).toEqual([]);
    expect(merged.shades).toHaveLength(1);
    expect(merged.shades[0]!.formulas).toEqual(["royale-4l", "apco-4l"]);
  });
});
