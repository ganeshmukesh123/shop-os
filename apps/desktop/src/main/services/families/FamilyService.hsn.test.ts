import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { ImportService } from "../import";
import { FamilyService } from "./FamilyService";

/** Spec 002 T089 (OD-5): an optional HSN on each variant, stored in item_variant.hsn_code. */
const pipe = (size: string, hsnCode?: string | null) => ({
  axes: { size },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 12_000,
  openingQtyMilli: 0,
  sealedPackOnly: false,
  isSerialTracked: false,
  ...(hsnCode === undefined ? {} : { hsnCode }),
});

function pipeShop() {
  const testDb = createTestDb();
  const families = new FamilyService(testDb.db, testDb.ctx);
  const { family, variants } = families.create({
    family: { name: "PVC Pipe", kind: "general", spec: {}, axisKeys: ["size"] },
    variants: [pipe("1 in", "3917"), pipe("2 in")],
  });
  return { testDb, families, family, variants };
}

const storedHsn = (testDb: ITestDb, variantId: string) =>
  (
    testDb.sqlite.prepare("select hsn_code from item_variant where id = ?").get(variantId) as {
      hsn_code: string | null;
    }
  ).hsn_code;

describe("HSN on a variant (spec 002 T089)", () => {
  it("stores the HSN given on create, and none when it is left out", () => {
    const { testDb, variants } = pipeShop();

    expect(variants.map((variant) => variant.hsnCode)).toEqual(["3917", null]);
    expect(storedHsn(testDb, variants[0]!.id)).toBe("3917");
  });

  it("takes an HSN on addVariants and changes or clears it on update", () => {
    const { testDb, families, family, variants } = pipeShop();

    const [added] = families.addVariants({
      familyId: family.id,
      variants: [pipe("3 in", "39172390")],
    }).variants;
    families.updateVariant({ id: variants[0]!.id, hsnCode: "391723" });
    families.updateVariant({ id: variants[1]!.id, hsnCode: "3917" });
    families.updateVariant({ id: variants[1]!.id, hsnCode: null });

    expect([
      storedHsn(testDb, added!.id),
      storedHsn(testDb, variants[0]!.id),
      storedHsn(testDb, variants[1]!.id),
    ]).toEqual(["39172390", "391723", null]);
  });

  it("refuses an HSN that is not 4, 6 or 8 digits", () => {
    const { families, variants } = pipeShop();

    expect(() => families.updateVariant({ id: variants[0]!.id, hsnCode: "391" })).toThrow(
      /HSN must be 4, 6 or 8 digits/,
    );
  });

  it("is saved by the item import", () => {
    const testDb = createTestDb();
    const imports = new ImportService(testDb.db, testDb.ctx, {
      readFile: () =>
        new TextEncoder().encode("Family,Size,Unit,Price,HSN\nElbow,1 in,pcs,45,3917"),
    });

    imports.commitItems({ previewId: imports.previewItems({ filePath: "items.csv" }).previewId });

    expect(
      testDb.sqlite
        .prepare("select hsn_code from item_variant where display_name like 'Elbow%'")
        .get(),
    ).toEqual({
      hsn_code: "3917",
    });
  });
});
