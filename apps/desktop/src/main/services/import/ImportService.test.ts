import { CoreError } from "@shopos/core";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { SearchService } from "../search";
import { ImportService } from "./ImportService";

/**
 * Spec 002 T073 (FR-011, FR-013, contracts import.*): a preview saves nothing; a commit is one
 * transaction; the same file twice creates nothing new; errors block a commit unless left out.
 */
const ITEMS_CSV = [
  "Family,Size,Unit,Price,Opening stock",
  "PVC Pipe,1 in,pcs,120,10",
  "PVC Pipe,2 in,pcs,180,5",
  "Copper wire,,metre,45,90",
].join("\n");

function importShop(files: Record<string, string>) {
  const testDb = createTestDb();
  const readFile = (filePath: string) => {
    const text = files[filePath];
    if (text === undefined) throw new Error("ENOENT");
    return new TextEncoder().encode(text);
  };
  return { testDb, imports: new ImportService(testDb.db, testDb.ctx, { readFile }) };
}

const countOf = (testDb: ITestDb, table: string) =>
  (testDb.sqlite.prepare(`select count(*) as rowCount from ${table}`).get() as { rowCount: number })
    .rowCount;

const codeOf = (action: () => unknown) => {
  try {
    action();
  } catch (caughtError) {
    if (caughtError instanceof CoreError) return caughtError.code;
    throw caughtError;
  }
  return undefined;
};

describe("ImportService items (spec 002 T073)", () => {
  it("previews without saving, then commits both families with their opening stock", () => {
    const { testDb, imports } = importShop({ "items.csv": ITEMS_CSV });
    const familiesBefore = countOf(testDb, "item_family");

    const preview = imports.previewItems({ filePath: "items.csv" });
    expect(preview).toMatchObject({ rowsOk: 3, errors: [], duplicateGroups: [], missingUnits: [] });
    expect(countOf(testDb, "item_family")).toBe(familiesBefore);

    expect(imports.commitItems({ previewId: preview.previewId })).toEqual({
      familiesCreated: 2,
      variantsCreated: 3,
    });
    expect(
      testDb.sqlite
        .prepare("select stock_milli from item_variant where display_name like 'Copper wire%'")
        .get(),
    ).toEqual({ stock_milli: 90_000 });
  });

  it("finds every row already in the shop the second time, and creates nothing new", () => {
    const { testDb, imports } = importShop({ "items.csv": ITEMS_CSV });
    imports.commitItems({ previewId: imports.previewItems({ filePath: "items.csv" }).previewId });
    const variantsAfterFirst = countOf(testDb, "item_variant");

    const again = imports.previewItems({ filePath: "items.csv" });

    expect(again.alreadyInShop).toEqual([2, 3, 4]);
    expect(imports.commitItems({ previewId: again.previewId })).toEqual({
      familiesCreated: 0,
      variantsCreated: 0,
    });
    expect(countOf(testDb, "item_variant")).toBe(variantsAfterFirst);
  });

  it("makes the imported items findable in the bill search at once", () => {
    const testDb = createTestDb();
    const search = new SearchService(testDb.db, testDb.ctx);
    const imports = new ImportService(testDb.db, testDb.ctx, {
      readFile: () => new TextEncoder().encode(ITEMS_CSV),
      search,
    });

    imports.commitItems({ previewId: imports.previewItems({ filePath: "items.csv" }).previewId });

    expect(search.search("copper").length).toBeGreaterThan(0);
  });

  it("keeps the first of two identical rows and saves the rest of the file", () => {
    const { imports } = importShop({
      "items.csv": `${ITEMS_CSV}\nPVC Pipe,1 in,pcs,125,2`,
    });
    const preview = imports.previewItems({ filePath: "items.csv" });

    expect(preview.duplicateGroups).toEqual([{ rows: [2, 5], existing: [] }]);
    expect(imports.commitItems({ previewId: preview.previewId })).toEqual({
      familiesCreated: 2,
      variantsCreated: 3,
    });
  });

  it("refuses a commit with error rows unless they are left out", () => {
    const { testDb, imports } = importShop({
      "items.csv": `${ITEMS_CSV}\nElbow,1 in,,45,`,
    });
    const familiesBefore = countOf(testDb, "item_family");
    const preview = imports.previewItems({ filePath: "items.csv" });
    expect(preview.errors).toEqual([{ row: 5, column: "Unit", message: "Unit is required" }]);

    expect(codeOf(() => imports.commitItems({ previewId: preview.previewId }))).toBe(
      "PREVIEW_HAS_ERRORS",
    );
    expect(countOf(testDb, "item_family")).toBe(familiesBefore);
    expect(
      imports.commitItems({ previewId: preview.previewId, excludeErrorRows: true }).variantsCreated,
    ).toBe(3);
  });

  it("saves nothing at all when one family fails part way: the commit is one transaction", () => {
    const { testDb, imports } = importShop({
      // The second family's name is over 120 letters: the preview passes it, families.create refuses
      "items.csv": `Family,Size,Unit,Price\nPVC Pipe,1 in,pcs,120\n${"Long".repeat(31)},1 in,pcs,10`,
    });
    const preview = imports.previewItems({ filePath: "items.csv" });
    const familiesBefore = countOf(testDb, "item_family");

    expect(() => imports.commitItems({ previewId: preview.previewId })).toThrow();
    expect(countOf(testDb, "item_family")).toBe(familiesBefore);
  });

  it("says when the file cannot be read, is not a sheet, or the preview has expired", () => {
    let nowMs = Date.now();
    const testDb = createTestDb();
    const imports = new ImportService(testDb.db, testDb.ctx, {
      readFile: () => new TextEncoder().encode(ITEMS_CSV),
      nowMs: () => nowMs,
    });
    const preview = imports.previewItems({ filePath: "items.csv" });
    nowMs += 31 * 60 * 1000;

    expect(codeOf(() => imports.commitItems({ previewId: preview.previewId }))).toBe(
      "PREVIEW_EXPIRED",
    );
    expect(codeOf(() => imports.previewItems({ filePath: "items.pdf" }))).toBe(
      "UNSUPPORTED_FORMAT",
    );
    expect(
      codeOf(() =>
        new ImportService(testDb.db, testDb.ctx, {
          readFile: () => {
            throw new Error("ENOENT");
          },
        }).previewItems({ filePath: "gone.csv" }),
      ),
    ).toBe("UNREADABLE_FILE");
  });
});

const SUPREME_CSV = "Family,Brand,Size,Unit,Price\nPVC Pipe,Supreme,1 in,pcs,120";
const ASHIRVAD_CSV = [
  "Family,Brand,Size,Unit,Price",
  "PVC Pipe,Ashirvad,1 in,pcs,110",
  "PVC Pipe,Ashirvad,2 in,pcs,170",
].join("\n");
const TURPENTINE_CSV = "Family,Size,Unit,Price\nTurpentine,500 ml,pcs,90";
const THINNER_CSV = [
  "Family,Kind,Size,Unit,Price,Petroleum class,Declared quantity,Declared unit",
  "Turpentine,thinner_solvent,1 L,pcs,180,B,1,litre",
].join("\n");

const commitFile = (imports: ImportService, filePath: string) =>
  imports.commitItems({ previewId: imports.previewItems({ filePath }).previewId });

const variantsOfFamilies = (testDb: ITestDb, familyName: string) =>
  testDb.sqlite
    .prepare(
      `select brand.name as brandName, count(item_variant.id) as variantCount
       from item_family left join brand on brand.id = item_family.brand_id
       join item_variant on item_variant.family_id = item_family.id
       where item_family.name = ? group by item_family.id order by brand.name`,
    )
    .all(familyName);

describe("ImportService items against the shop's families (FR-ITM-008, research D5)", () => {
  it("reports Ashirvad's PVC Pipe rows when the shop's PVC Pipe is Supreme's, adding none", () => {
    const { testDb, imports } = importShop({
      "supreme.csv": SUPREME_CSV,
      "ashirvad.csv": ASHIRVAD_CSV,
    });
    commitFile(imports, "supreme.csv");

    const preview = imports.previewItems({ filePath: "ashirvad.csv" });

    const message = "The shop's PVC Pipe has brand Supreme. Give this family another name";
    expect(preview.alreadyInShop).toEqual([]);
    expect(preview.errors).toEqual([
      { row: 2, column: "Brand", message },
      { row: 3, column: "Brand", message },
    ]);
    imports.commitItems({ previewId: preview.previewId, excludeErrorRows: true });
    expect(variantsOfFamilies(testDb, "PVC Pipe")).toEqual([
      { brandName: "Supreme", variantCount: 1 },
    ]);
  });

  it("reports a row whose kind differs from the shop's family of that name and leaves it out", () => {
    const { testDb, imports } = importShop({
      "turpentine.csv": TURPENTINE_CSV,
      "thinner.csv": THINNER_CSV,
    });
    commitFile(imports, "turpentine.csv");

    const preview = imports.previewItems({ filePath: "thinner.csv" });

    expect(preview.errors).toEqual([
      { row: 2, column: "Kind", message: "Kind must be general, like Turpentine in the shop" },
    ]);
    imports.commitItems({ previewId: preview.previewId, excludeErrorRows: true });
    expect(variantsOfFamilies(testDb, "Turpentine")).toEqual([
      { brandName: null, variantCount: 1 },
    ]);
  });

  it("refuses the commit when a family of another kind was added after the preview", () => {
    const { testDb, imports } = importShop({
      "turpentine.csv": TURPENTINE_CSV,
      "thinner.csv": THINNER_CSV,
    });
    const preview = imports.previewItems({ filePath: "thinner.csv" });
    commitFile(imports, "turpentine.csv");

    expect(codeOf(() => imports.commitItems({ previewId: preview.previewId }))).toBe(
      "PREVIEW_EXPIRED",
    );
    expect(variantsOfFamilies(testDb, "Turpentine")).toEqual([
      { brandName: null, variantCount: 1 },
    ]);
  });
});
