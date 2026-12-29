import { insertCatalogueRow } from "../../../../tests/helpers/catalogueRows";
import { createTestDb } from "../../../../tests/helpers/testDb";
import { tintShop } from "../../../../tests/helpers/tintShop";
import { MergeService } from "../../services/merge";
import { TintRepository } from "./TintRepository";

const LIBRARY_SHADE = {
  source: "library",
  brandId: null,
  shadeCard: null,
  customerLabel: null,
  siteLabel: null,
} as const;

describe("TintRepository", () => {
  it("matches literal percent, underscore and backslash in shade names and codes", () => {
    const { db, ctx } = createTestDb();
    const repository = new TintRepository(db, ctx);
    const nameMatch = repository.insertShade({
      ...LIBRARY_SHADE,
      shadeName: "Blue 10%_\\ Satin",
      shadeCode: "BLUE-01",
    });
    const codeMatch = repository.insertShade({
      ...LIBRARY_SHADE,
      shadeName: "Sky Blue",
      shadeCode: "SKY-10%_\\",
    });
    repository.insertShade({
      ...LIBRARY_SHADE,
      shadeName: "Blue 10XY\\ Satin",
      shadeCode: "SKY-10XY\\",
    });

    expect(repository.searchShades("10%_\\").map(({ id }) => id)).toEqual([
      nameMatch.id,
      codeMatch.id,
    ]);
  });

  it("returns only the current shop's formulas for the requested shade and base", () => {
    const { testDb, pastel4l, white1l, blue } = tintShop();
    const repository = new TintRepository(testDb.db, testDb.ctx);
    const otherShop = new TintRepository(testDb.db, { ...testDb.ctx, shopId: "other-shop" });
    const shade = repository.insertShade({
      ...LIBRARY_SHADE,
      shadeName: "Sky Blue",
      shadeCode: "SKY-01",
    });
    const recipe = {
      shadeId: shade.id,
      baseVariantId: pastel4l.id,
      version: 1,
      lines: [{ colorantVariantId: blue.id, qtyMilli: 12_000 }],
    };
    const localFormula = repository.insertFormula(recipe);
    otherShop.insertFormula({ ...recipe, version: 2 });
    repository.insertFormula({ ...recipe, baseVariantId: white1l.id });

    expect(repository.formulasFor(shade.id, [pastel4l.id])).toEqual([localFormula]);
  });

  it("returns shade prices for the current shop ordered by updatedAt desc, then id desc, with mergedIntoId", () => {
    const { testDb, families, pastel4l, white1l } = tintShop();
    const repository = new TintRepository(testDb.db, testDb.ctx);
    const shade = repository.insertShade({
      ...LIBRARY_SHADE,
      shadeName: "Sky Blue",
      shadeCode: "SKY-02",
    });
    const extraCan = (name: string) =>
      families.create({
        family: { name, kind: "base_paint", spec: {}, axisKeys: ["pack_size"] },
        variants: [
          {
            axes: { pack_size: "4 L" },
            baseUom: "pcs",
            allowDecimal: false,
            sellingPricePaise: 145_000,
            openingQtyMilli: 0,
            declaredQtyMilli: 4_000,
            declaredUom: "litre",
            petroleumClass: "B",
            sealedPackOnly: true,
            isSerialTracked: false,
          },
        ],
      }).variants[0]!;
    const mergedCan = extraCan("Old Royale");
    const tiedNewerIdCan = extraCan("Royale Shelf 2");
    new MergeService(testDb.db, testDb.ctx).merge({
      survivorId: pastel4l.id,
      mergedId: mergedCan.id,
      reason: "Entered twice",
    });
    insertCatalogueRow(testDb.sqlite, "tint_shade_price", {
      id: "0193b5a2-0000-7000-8000-000000000001",
      shade_id: shade.id,
      base_variant_id: mergedCan.id,
      price_paise: 155_000,
      updated_at: 10,
    });
    insertCatalogueRow(testDb.sqlite, "tint_shade_price", {
      id: "0193b5a2-0000-7000-8000-000000000002",
      shade_id: shade.id,
      base_variant_id: tiedNewerIdCan.id,
      price_paise: 156_000,
      updated_at: 10,
    });
    insertCatalogueRow(testDb.sqlite, "tint_shade_price", {
      id: "0193b5a2-0000-7000-8000-000000000003",
      shade_id: shade.id,
      base_variant_id: pastel4l.id,
      price_paise: 160_000,
      updated_at: 20,
    });
    insertCatalogueRow(testDb.sqlite, "tint_shade_price", {
      shop_id: "other-shop",
      shade_id: shade.id,
      base_variant_id: white1l.id,
      price_paise: 999_000,
      updated_at: 99,
    });

    expect(repository.shadePrices(shade.id)).toEqual([
      { baseVariantId: pastel4l.id, pricePaise: 160_000, mergedIntoId: null },
      { baseVariantId: tiedNewerIdCan.id, pricePaise: 156_000, mergedIntoId: null },
      { baseVariantId: mergedCan.id, pricePaise: 155_000, mergedIntoId: pastel4l.id },
    ]);
  });

  it("matches existing library shades canonically regardless of stored case or extra whitespace", () => {
    const { db, ctx, sqlite } = createTestDb();
    const repository = new TintRepository(db, ctx);
    const brandId = "0193b5a2-0000-7000-8000-000000000099";
    insertCatalogueRow(sqlite, "brand", { id: brandId, name: "Asian Paints" });
    const lowerShade = repository.insertShade({
      ...LIBRARY_SHADE,
      brandId,
      shadeCode: "ab12",
      shadeName: "Aqua Mist",
    });
    const spacedShade = repository.insertShade({
      ...LIBRARY_SHADE,
      brandId,
      shadeCode: "  ap   7241 ",
      shadeName: "Magnolia Mist",
    });

    expect(repository.findLibraryShade(brandId, "AB12")?.id).toBe(lowerShade.id);
    expect(repository.findLibraryShade(brandId, "  ab12 ")?.id).toBe(lowerShade.id);
    expect(repository.findLibraryShade(brandId, "AP 7241")?.id).toBe(spacedShade.id);
  });

  it("builds a per-brand canonical shade index preserving exact-match precedence over older legacy rows", () => {
    const { db, ctx, sqlite } = createTestDb();
    const repository = new TintRepository(db, ctx);
    const brandId = "0193b5a2-0000-7000-8000-000000000098";
    insertCatalogueRow(sqlite, "brand", { id: brandId, name: "Asian Paints" });

    insertCatalogueRow(sqlite, "tint_shade", {
      id: "0193b5a2-0000-7000-8000-000000000101",
      brand_id: brandId,
      shade_code: "ab12",
      shade_name: "Legacy Aqua",
      source: "library",
      created_at: 100,
    });
    insertCatalogueRow(sqlite, "tint_shade", {
      id: "0193b5a2-0000-7000-8000-000000000102",
      brand_id: brandId,
      shade_code: "AB12",
      shade_name: "Exact Aqua",
      source: "library",
      created_at: 200,
    });
    insertCatalogueRow(sqlite, "tint_shade", {
      id: "0193b5a2-0000-7000-8000-000000000103",
      brand_id: brandId,
      shade_code: "  xy  99 ",
      shade_name: "First Legacy XY",
      source: "library",
      created_at: 100,
    });
    insertCatalogueRow(sqlite, "tint_shade", {
      id: "0193b5a2-0000-7000-8000-000000000104",
      brand_id: brandId,
      shade_code: "xy 99",
      shade_name: "Second Legacy XY",
      source: "library",
      created_at: 200,
    });

    const index = repository.libraryShadeIndexForBrand(brandId);
    expect(index.get("AB12")?.id).toBe("0193b5a2-0000-7000-8000-000000000102");
    expect(index.get("XY 99")?.id).toBe("0193b5a2-0000-7000-8000-000000000103");
    expect(index.get("AB12")?.id).toBe(repository.findLibraryShade(brandId, "AB12")?.id);
    expect(index.get("XY 99")?.id).toBe(repository.findLibraryShade(brandId, "XY 99")?.id);
  });
});
