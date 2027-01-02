import { CoreError } from "@shopos/core";
import { shadeImportShop } from "../../../../tests/helpers/shadeImportShop";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { ImportService } from "./ImportService";

const ITEMS_CSV_V1 = [
  "Family,Brand,Kind,Unit,Price,Opening stock",
  "PVC Pipe,Supreme,general,pcs,120,10",
].join("\n");

const ITEMS_CSV_V2 = [
  "Family,Brand,Kind,Unit,Price,Opening stock",
  "PVC Pipe,Supreme,general,pcs,150,10",
].join("\n");

const SHADES_CSV_V1 = [
  "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
  "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,12.5",
].join("\n");

const SHADES_CSV_V2 = [
  "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
  "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,14.0",
].join("\n");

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

describe("ImportService source freshness verification (spec 020 FR-014)", () => {
  it("rejects commitItems with PREVIEW_EXPIRED and zero writes when source bytes change", () => {
    const testDb = createTestDb();
    let currentBytes: string | null = ITEMS_CSV_V1;
    const imports = new ImportService(testDb.db, testDb.ctx, {
      readFile: () => {
        if (currentBytes === null) throw new Error("ENOENT");
        return new TextEncoder().encode(currentBytes);
      },
    });
    const familiesBefore = countOf(testDb, "item_family");
    const preview = imports.previewItems({ filePath: "items.csv" });

    currentBytes = ITEMS_CSV_V2;
    expect(codeOf(() => imports.commitItems({ previewId: preview.previewId }))).toBe(
      "PREVIEW_EXPIRED",
    );
    expect(countOf(testDb, "item_family")).toBe(familiesBefore);

    // Stale preview is invalidated even if the original bytes are restored
    currentBytes = ITEMS_CSV_V1;
    expect(codeOf(() => imports.commitItems({ previewId: preview.previewId }))).toBe(
      "PREVIEW_EXPIRED",
    );
    expect(countOf(testDb, "item_family")).toBe(familiesBefore);
  });

  it("rejects commitItems with PREVIEW_EXPIRED and zero writes when source file is removed", () => {
    const testDb = createTestDb();
    let currentBytes: string | null = ITEMS_CSV_V1;
    const imports = new ImportService(testDb.db, testDb.ctx, {
      readFile: () => {
        if (currentBytes === null) throw new Error("ENOENT");
        return new TextEncoder().encode(currentBytes);
      },
    });
    const familiesBefore = countOf(testDb, "item_family");
    const preview = imports.previewItems({ filePath: "items.csv" });

    currentBytes = null;
    expect(codeOf(() => imports.commitItems({ previewId: preview.previewId }))).toBe(
      "PREVIEW_EXPIRED",
    );
    expect(countOf(testDb, "item_family")).toBe(familiesBefore);
  });

  it("rejects commitShades with PREVIEW_EXPIRED and zero writes when source bytes change", () => {
    const shop = shadeImportShop(SHADES_CSV_V1);
    let currentBytes: string | null = SHADES_CSV_V1;
    const imports = new ImportService(shop.testDb.db, shop.testDb.ctx, {
      readFile: () => {
        if (currentBytes === null) throw new Error("ENOENT");
        return new TextEncoder().encode(currentBytes);
      },
    });
    const preview = imports.previewShades({ filePath: "shades.csv" });

    currentBytes = SHADES_CSV_V2;
    expect(codeOf(() => imports.commitShades({ previewId: preview.previewId }))).toBe(
      "PREVIEW_EXPIRED",
    );
    expect(countOf(shop.testDb, "tint_shade")).toBe(0);
    expect(countOf(shop.testDb, "tint_formula")).toBe(0);
  });

  it("rejects commitShades with PREVIEW_EXPIRED and zero writes when source file is removed", () => {
    const shop = shadeImportShop(SHADES_CSV_V1);
    let currentBytes: string | null = SHADES_CSV_V1;
    const imports = new ImportService(shop.testDb.db, shop.testDb.ctx, {
      readFile: () => {
        if (currentBytes === null) throw new Error("ENOENT");
        return new TextEncoder().encode(currentBytes);
      },
    });
    const preview = imports.previewShades({ filePath: "shades.csv" });

    currentBytes = null;
    expect(codeOf(() => imports.commitShades({ previewId: preview.previewId }))).toBe(
      "PREVIEW_EXPIRED",
    );
    expect(countOf(shop.testDb, "tint_shade")).toBe(0);
    expect(countOf(shop.testDb, "tint_formula")).toBe(0);
  });
});
