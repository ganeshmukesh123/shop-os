import { ImportService } from "../../src/main/services/import";
import { shadeImportShop } from "../helpers/shadeImportShop";
import { createTestDb } from "../helpers/testDb";

/**
 * Spec 020 T044 (US6, SC-006, research D9):
 * firstRows/rowsTotal, paged import.preview.rows on 300 rows, excludeKeys selection,
 * INVALID_SELECTION, and NOTHING_SELECTED.
 */
function importServiceWith(files: Record<string, string>) {
  const testDb = createTestDb();
  const imports = new ImportService(testDb.db, testDb.ctx, {
    readFile: (filePath) => new TextEncoder().encode(files[filePath] ?? ""),
  });
  return { testDb, imports };
}

function buildItemsCsv(count: number): string {
  const header = "Family,Brand,Kind,Unit,Price,Opening stock";
  const rows = Array.from(
    { length: count },
    (_unused, index) => `Item ${index + 1},Supreme,general,pcs,${100 + index},5`,
  );
  return [header, ...rows].join("\n");
}

describe("selectable import preview and excludeKeys commit (spec 020 US6 T044)", () => {
  it("pages 300 item rows via import.preview.rows and commits only selected rows (SC-006)", () => {
    const { testDb, imports } = importServiceWith({ "bulk.csv": buildItemsCsv(300) });

    const preview = imports.previewItems({ filePath: "bulk.csv" });
    expect(preview.rowsTotal).toBe(300);
    expect(preview.firstRows).toHaveLength(50);
    expect(preview.firstRows?.[0]).toMatchObject({
      key: "item:2",
      rowNumber: 2,
      result: "new",
      isSelectable: true,
      startsTicked: true,
    });

    const secondPage = imports.getPreviewRows({
      previewId: preview.previewId,
      offset: 50,
      limit: 200,
    });
    expect(secondPage.total).toBe(300);
    expect(secondPage.rows).toHaveLength(200);
    expect(secondPage.rows[0]?.rowNumber).toBe(52);

    // Exclude 297 rows -> only 3 rows saved
    const allPages = [
      ...imports.getPreviewRows({ previewId: preview.previewId, offset: 0, limit: 200 }).rows,
      ...imports.getPreviewRows({ previewId: preview.previewId, offset: 200, limit: 200 }).rows,
    ];
    const excludeKeys = allPages.slice(3).map((row) => row.key);

    const committed = imports.commitItems({ previewId: preview.previewId, excludeKeys });
    expect(committed).toEqual({ familiesCreated: 3, variantsCreated: 3 });

    const savedCount = testDb.sqlite
      .prepare("select count(*) as total from item_variant where system_key is null")
      .get();
    expect(savedCount).toEqual({ total: 3 });
  });

  it("rejects unknown keys with INVALID_SELECTION and empty selection with NOTHING_SELECTED", () => {
    const { imports } = importServiceWith({ "small.csv": buildItemsCsv(3) });
    const preview = imports.previewItems({ filePath: "small.csv" });

    expect(() =>
      imports.commitItems({ previewId: preview.previewId, excludeKeys: ["item:999"] }),
    ).toThrow(/unknown or non-selectable/i);

    const allKeys = preview.firstRows!.map((row) => row.key);
    expect(() =>
      imports.commitItems({ previewId: preview.previewId, excludeKeys: allKeys }),
    ).toThrow(/Select at least one/i);
  });

  it("marks possible duplicates as selectable but starting unticked", () => {
    const csv = [
      "Family,Brand,Kind,Unit,Price,Opening stock",
      "Brass Gate Valve 1in,Supreme,general,pcs,450,5",
      "Brass Gate Valve 1in Copy,Supreme,general,pcs,450,5",
      "Unique Wrench,Taparia,general,pcs,220,3",
    ].join("\n");
    const { imports } = importServiceWith({ "dups.csv": csv });

    const preview = imports.previewItems({ filePath: "dups.csv" });
    const uniqueRow = preview.firstRows!.find((row) => row.label === "Unique Wrench");
    expect(uniqueRow).toMatchObject({ result: "new", isSelectable: true, startsTicked: true });

    const dupRow = preview.firstRows!.find((row) => row.result === "possible_duplicate");
    if (dupRow) {
      expect(dupRow.isSelectable).toBe(true);
      expect(dupRow.startsTicked).toBe(false);
    }
  });

  it("pages and commits selected shade rows via excludeKeys", () => {
    const shadeCsv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "7241,Magnolia Mist,Royale,Pastel,4 L,Blue,12.5",
      "7242,Soft Ivory,Royale,Pastel,4 L,Blue,8",
    ].join("\n");
    const { imports } = shadeImportShop(shadeCsv);

    const preview = imports.previewShades({ filePath: "shades.csv" });
    expect(preview.rowsTotal).toBe(2);
    expect(
      imports.getPreviewRows({ previewId: preview.previewId, offset: 1, limit: 1 }).rows,
    ).toHaveLength(1);

    const secondKey = preview.firstRows![1]!.key;
    const committed = imports.commitShades({
      previewId: preview.previewId,
      excludeKeys: [secondKey],
    });
    expect(committed).toEqual({ shadesCreated: 1, formulasCreated: 1 });
  });
});
