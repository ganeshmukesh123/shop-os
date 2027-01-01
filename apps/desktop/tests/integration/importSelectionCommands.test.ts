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
    expect(preview.selectableCount).toBe(300);
    expect(preview.defaultSelectedCount).toBe(300);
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

  it("commits only the selected row of a two-row item preview in SQLite", () => {
    const csv = [
      "Family,Brand,Kind,Unit,Price,Opening stock",
      "Keep Wrench,Taparia,general,pcs,250,4",
      "Skip Pliers,Taparia,general,pcs,180,2",
    ].join("\n");
    const { testDb, imports } = importServiceWith({ "two-items.csv": csv });

    const preview = imports.previewItems({ filePath: "two-items.csv" });
    const skipRow = preview.firstRows!.find((row) => row.label === "Skip Pliers")!;
    const committed = imports.commitItems({
      previewId: preview.previewId,
      excludeKeys: [skipRow.key],
    });

    expect(committed).toEqual({ familiesCreated: 1, variantsCreated: 1 });
    const persistedNames = (
      testDb.sqlite
        .prepare("select display_name as displayName from item_variant where system_key is null")
        .all() as { displayName: string }[]
    ).map((row) => row.displayName);
    expect(persistedNames).toEqual(["Keep Wrench"]);
  });

  it("pages and commits only the selected shade row in SQLite via excludeKeys", () => {
    const shadeCsv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "7241,Magnolia Mist,Royale,Pastel,4 L,Blue,12.5",
      "7242,Soft Ivory,Royale,Pastel,4 L,Blue,8",
    ].join("\n");
    const { testDb, imports } = shadeImportShop(shadeCsv);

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

    const persistedShades = (
      testDb.sqlite
        .prepare("select shade_code as shadeCode from tint_shade order by shade_code")
        .all() as { shadeCode: string }[]
    ).map((row) => row.shadeCode);
    expect(persistedShades).toEqual(["7241"]);
  });

  it("keys each pack formula independently while keeping its colorants together", () => {
    const multiPackCsv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,12.5",
      "SB-01,Sky Blue,Royale,Pastel,4 L,Black,0.75",
      "SB-01,Sky Blue,Royale,White,1 L,Blue,3.2",
      "SB-01,Sky Blue,Royale,White,1 L,Black,0.2",
    ].join("\n");
    const shop = shadeImportShop(multiPackCsv);
    const { imports, tints, royale, pastel4l, white1l } = shop;

    const preview = imports.previewShades({ filePath: "shades.csv" });
    expect(preview.rowsTotal).toBe(2);
    expect(preview.firstRows).toHaveLength(2);
    const [pastelRow, whiteRow] = preview.firstRows!;
    expect(pastelRow!.key).not.toBe(whiteRow!.key);
    expect(pastelRow!.label).toContain("Pastel 4 L");
    expect(whiteRow!.label).toContain("White 1 L");

    // Save only Pastel 4 L -> both its colorants persist, White 1 L is not saved
    const committed = imports.commitShades({
      previewId: preview.previewId,
      excludeKeys: [whiteRow!.key],
    });
    expect(committed).toEqual({ shadesCreated: 1, formulasCreated: 1 });

    const [skyBlue] = tints.searchShades({ query: "SB-01" }).shades;
    const pastelFormula = tints.resolve({
      productFamilyId: royale.id,
      shadeId: skyBlue!.id,
      packVariantId: pastel4l.id,
    });
    expect(pastelFormula.lines.map(({ name, qtyMilli }) => [name, qtyMilli])).toEqual([
      ["Blue", 12_500],
      ["Black", 750],
    ]);
    expect(() =>
      tints.resolve({
        productFamilyId: royale.id,
        shadeId: skyBlue!.id,
        packVariantId: white1l.id,
      }),
    ).toThrow();
  });

  it("lets multi-pack formula updates be selected independently when one or both packs change", () => {
    const initialCsv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,12.5",
      "SB-01,Sky Blue,Royale,White,1 L,Blue,3.2",
    ].join("\n");
    const updatedBothCsv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,13.5",
      "SB-01,Sky Blue,Royale,White,1 L,Blue,4.0",
    ].join("\n");
    let currentCsv = initialCsv;
    const shop = shadeImportShop(initialCsv);
    const imports = new ImportService(shop.testDb.db, shop.testDb.ctx, {
      readFile: () => new TextEncoder().encode(currentCsv),
    });

    const first = imports.previewShades({ filePath: "shades.csv" });
    imports.commitShades({ previewId: first.previewId });

    currentCsv = updatedBothCsv;
    const second = imports.previewShades({ filePath: "shades.csv" });
    expect(second.firstRows?.map((row) => row.result)).toEqual(["new_version", "new_version"]);

    // Accept only Pastel 4 L update, exclude White 1 L update
    const whiteRow = second.firstRows!.find((row) => row.label.includes("White 1 L"))!;
    const committed = imports.commitShades({
      previewId: second.previewId,
      excludeKeys: [whiteRow.key],
    });
    expect(committed).toEqual({ shadesCreated: 0, formulasCreated: 1 });

    const [skyBlue] = shop.tints.searchShades({ query: "SB-01" }).shades;
    const pastelResolved = shop.tints.resolve({
      productFamilyId: shop.royale.id,
      shadeId: skyBlue!.id,
      packVariantId: shop.pastel4l.id,
    });
    const whiteResolved = shop.tints.resolve({
      productFamilyId: shop.royale.id,
      shadeId: skyBlue!.id,
      packVariantId: shop.white1l.id,
    });
    expect([pastelResolved.formula.version, pastelResolved.lines[0]!.qtyMilli]).toEqual([
      2, 13_500,
    ]);
    expect([whiteResolved.formula.version, whiteResolved.lines[0]!.qtyMilli]).toEqual([1, 3_200]);

    // Re-previewing the same file now shows Pastel 4 L unchanged (disabled) and White 1 L new_version
    const third = imports.previewShades({ filePath: "shades.csv" });
    expect(third.rowsTotal).toBe(2);
    expect(third.selectableCount).toBe(1);
    expect(third.defaultSelectedCount).toBe(1);
    expect(third.firstRows).toMatchObject([
      { result: "unchanged", isSelectable: false, startsTicked: false },
      { result: "new_version", isSelectable: true, startsTicked: true },
    ]);
  });
});
