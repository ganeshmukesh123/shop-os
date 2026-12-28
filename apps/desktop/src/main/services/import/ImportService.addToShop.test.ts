import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { ImportService } from "./ImportService";

/**
 * Spec 002 T073 (FR-011, contracts import.items.commit): a second file adds a new size to a family
 * the shop already has, and finds a brand or category by name (ignoring case) or makes it.
 */
const FIRST_CSV = ["Family,Size,Unit,Price", "PVC Pipe,1 in,pcs,120", "PVC Pipe,2 in,pcs,180"].join(
  "\n",
);
const MORE_CSV = [
  "Family,Brand,Category,Size,Unit,Price",
  "PVC Pipe,,,3 in,pcs,250",
  "Elbow,Supreme,Fittings,1 in,pcs,45",
  "Tee,supreme,fittings,1 in,pcs,50",
].join("\n");

function importShop() {
  const testDb = createTestDb();
  const files: Record<string, string> = { "first.csv": FIRST_CSV, "more.csv": MORE_CSV };
  const readFile = (filePath: string) => new TextEncoder().encode(files[filePath] ?? "");
  return { testDb, imports: new ImportService(testDb.db, testDb.ctx, { readFile }) };
}

const countOf = (testDb: ITestDb, table: string) =>
  (testDb.sqlite.prepare(`select count(*) as rowCount from ${table}`).get() as { rowCount: number })
    .rowCount;

describe("ImportService items: adding to the shop (spec 002 T073)", () => {
  it("adds a new size to a family the shop has, and finds or makes brands and categories", () => {
    const { testDb, imports } = importShop();
    imports.commitItems({ previewId: imports.previewItems({ filePath: "first.csv" }).previewId });
    const brandsBefore = countOf(testDb, "brand");
    const categoriesBefore = countOf(testDb, "category");

    const totals = imports.commitItems({
      previewId: imports.previewItems({ filePath: "more.csv" }).previewId,
    });

    expect(totals).toEqual({ familiesCreated: 2, variantsCreated: 3 });
    expect(
      testDb.sqlite
        .prepare(
          "select count(*) as sizes from item_variant v join item_family f on f.id = v.family_id where f.name = 'PVC Pipe'",
        )
        .get(),
    ).toEqual({ sizes: 3 });
    expect(countOf(testDb, "brand")).toBe(brandsBefore + 1);
    expect(countOf(testDb, "category")).toBe(categoriesBefore + 1);
  });
});
