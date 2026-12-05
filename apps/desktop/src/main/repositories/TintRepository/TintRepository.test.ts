import { createTestDb } from "../../../../tests/helpers/testDb";
import { tintShop } from "../../../../tests/helpers/tintShop";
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
});
