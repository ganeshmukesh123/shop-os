import { CoreError } from "@shopos/core";
import { shadeImportShop } from "../../../../tests/helpers/shadeImportShop";
import { TintService } from "../tinting";
import { ImportService } from "./ImportService";

/**
 * Spec 002 T073, shades (FR-013, quickstart 4 step 5): a shade file with 2 bad rows; the preview
 * lists both and saves nothing; the commit saves the good shade with its formula.
 */
const SHADES_CSV = [
  "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
  "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,12.5",
  "SB-01,Sky Blue,Royale,Pastel,4 L,Black,0.75",
  "RR-02,Rose,Royale,Pastel,4 L,Red,8",
  "GG-03,Grey,Royale,Deep,4 L,Black,1",
].join("\n");

const CLEAN_CSV = [
  "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
  "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,12.5",
].join("\n");

/** Royale belongs to Asian Paints: a shade takes its base paint's brand (owner decision C). */
const shadeImport = (csv = SHADES_CSV) => shadeImportShop(csv);

const codeOf = (action: () => unknown) => {
  try {
    action();
  } catch (caughtError) {
    if (caughtError instanceof CoreError) return caughtError.code;
    throw caughtError;
  }
  return undefined;
};

describe("ImportService shades (spec 002 T073)", () => {
  it("lists an unknown colorant and a can the shop does not have, and saves nothing", () => {
    const { imports, tints } = shadeImport();

    const preview = imports.previewShades({ filePath: "shades.csv" });

    expect(preview).toMatchObject({ shadesOk: 1, formulasOk: 1 });
    expect(preview.errors).toEqual([
      { row: 4, column: "Colorant", message: 'Colorant "Red" is not one of the shop\'s colorants' },
      { row: 5, column: "Base type", message: "Royale has no Deep 4 L can" },
    ]);
    expect(tints.searchShades({ query: "" }).shades).toEqual([]);
  });

  it("commits the good shade with its formula once the bad rows are left out", () => {
    const { imports, tints, royale, pastel4l } = shadeImport();
    const preview = imports.previewShades({ filePath: "shades.csv" });

    expect(codeOf(() => imports.commitShades({ previewId: preview.previewId }))).toBe(
      "PREVIEW_HAS_ERRORS",
    );
    expect(imports.commitShades({ previewId: preview.previewId, excludeErrorRows: true })).toEqual({
      shadesCreated: 1,
      formulasCreated: 1,
    });

    const [sky] = tints.searchShades({ query: "sky" }).shades;
    expect(sky).toMatchObject({ shadeCode: "SB-01", source: "library" });
    const resolved = tints.resolve({
      productFamilyId: royale.id,
      shadeId: sky!.id,
      packVariantId: pastel4l.id,
    });
    expect(resolved.lines.map(({ name, qtyMilli }) => [name, qtyMilli])).toEqual([
      ["Blue", 12_500],
      ["Black", 750],
    ]);
  });

  it("lists a colorant name that two colorants share, and saves no formula with it", () => {
    const { imports, families } = shadeImport(CLEAN_CSV);
    families.create({
      family: { name: "Blue Stainer", kind: "colorant", spec: {}, axisKeys: ["brand"] },
      variants: [
        {
          axes: { brand: "Other" },
          displayName: "Blue",
          baseUom: "ml",
          allowDecimal: true,
          sellingPricePaise: 300,
          openingQtyMilli: 0,
          petroleumClass: "B",
          declaredQtyMilli: 1_000_000,
          declaredUom: "ml",
          sealedPackOnly: false,
          isSerialTracked: false,
        },
      ],
    });

    const preview = imports.previewShades({ filePath: "shades.csv" });

    expect(preview).toMatchObject({ shadesOk: 0, formulasOk: 0 });
    expect(preview.errors).toEqual([
      {
        row: 2,
        column: "Colorant",
        message: 'Colorant "Blue" is the name of more than one item. Rename one of them',
      },
    ]);
  });
});

/** Spec 002 T091 (OD-6): a shade file imported again is matched on brand + shade code. */
const SKY_BLUE = (blueMl: string) =>
  [
    "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
    `SB-01,Sky Blue,Royale,Pastel,4 L,Blue,${blueMl}`,
    "SB-01,Sky Blue,Royale,Pastel,4 L,Black,0.75",
  ].join("\n");

/** Royale is Asian Paints' base paint, so its shades go under that brand (owner decision C). */
function importTwice(secondFile: string) {
  const shop = shadeImportShop(SKY_BLUE("12.5"));
  let file = SKY_BLUE("12.5");
  const imports = new ImportService(shop.testDb.db, shop.testDb.ctx, {
    readFile: () => new TextEncoder().encode(file),
  });
  const first = imports.previewShades({ filePath: "shades.csv" });
  imports.commitShades({ previewId: first.previewId });
  file = secondFile;
  return { ...shop, imports, first, second: imports.previewShades({ filePath: "shades.csv" }) };
}

describe("ImportService shades, imported again (spec 002 T091)", () => {
  it("counts a first import as new shades", () => {
    const { first } = importTwice(SKY_BLUE("12.5"));

    expect(first).toMatchObject({ newShades: 1, newVersions: 0, unchanged: 0 });
  });

  it("skips a shade whose mix is the same, and creates nothing", () => {
    const { imports, second, testDb } = importTwice(SKY_BLUE("12.5"));

    expect(second).toMatchObject({ newShades: 0, newVersions: 0, unchanged: 1 });
    expect(imports.commitShades({ previewId: second.previewId })).toEqual({
      shadesCreated: 0,
      formulasCreated: 0,
    });
    expect(
      new TintService(testDb.db, testDb.ctx).searchShades({ query: "sky" }).shades,
    ).toHaveLength(1);
  });

  it("saves a changed mix as the next formula version of the same shade", () => {
    const { imports, second, testDb, royale, pastel4l } = importTwice(SKY_BLUE("13"));

    expect(second).toMatchObject({ newShades: 0, newVersions: 1, unchanged: 0 });
    expect(imports.commitShades({ previewId: second.previewId })).toEqual({
      shadesCreated: 0,
      formulasCreated: 1,
    });
    const tints = new TintService(testDb.db, testDb.ctx);
    const [sky] = tints.searchShades({ query: "sky" }).shades;
    const resolved = tints.resolve({
      productFamilyId: royale.id,
      shadeId: sky!.id,
      packVariantId: pastel4l.id,
    });
    expect([resolved.formula.version, resolved.lines[0]!.qtyMilli]).toEqual([2, 13_000]);
  });

  it("adds a new code as a new shade beside the old one", () => {
    const { second } = importTwice(`${SKY_BLUE("12.5")}\nMG-02,Mint,Royale,Pastel,4 L,Blue,3`);

    expect(second).toMatchObject({ newShades: 1, newVersions: 0, unchanged: 1 });
  });

  it("normalises new imported shade codes and reuses existing lowercase library rows", () => {
    const lowercaseCsv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "ab12,Aqua Mist,Royale,Pastel,4 L,Blue,10",
    ].join("\n");
    const shop = shadeImportShop(lowercaseCsv);
    const preview = shop.imports.previewShades({ filePath: "shades.csv" });
    shop.imports.commitShades({ previewId: preview.previewId });

    const [savedShade] = shop.tints.searchShades({ query: "ab12" }).shades;
    expect(savedShade?.shadeCode).toBe("AB12");

    // Re-importing against a pre-existing lowercase row reuses its shade ID
    shop.testDb.sqlite
      .prepare("update tint_shade set shade_code = 'ab12' where id = ?")
      .run(savedShade!.id);
    const uppercaseCsv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "AB12,Aqua Mist,Royale,Pastel,4 L,Blue,12",
    ].join("\n");
    const reimport = new ImportService(shop.testDb.db, shop.testDb.ctx, {
      readFile: () => new TextEncoder().encode(uppercaseCsv),
    });
    const secondPreview = reimport.previewShades({ filePath: "shades.csv" });
    expect(secondPreview).toMatchObject({ newShades: 0, newVersions: 1, unchanged: 0 });
    expect(reimport.commitShades({ previewId: secondPreview.previewId })).toEqual({
      shadesCreated: 0,
      formulasCreated: 1,
    });
    expect(shop.tints.searchShades({ query: "ab12" }).shades).toHaveLength(1);
  });

  it("rejects canonical-overflow shade codes (e.g. ß -> SS) in preview so valid sibling rows can still commit", () => {
    const mixedCsv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "1234567890123456789ß,German Eszett,Royale,Pastel,4 L,Blue,12.5",
      "SB-01,Sky Blue,Royale,Pastel,4 L,Blue,8",
    ].join("\n");
    const shop = shadeImportShop(mixedCsv);

    const preview = shop.imports.previewShades({ filePath: "shades.csv" });
    expect(preview).toMatchObject({ shadesOk: 1, formulasOk: 1, newShades: 1 });
    expect(preview.errors).toEqual([
      { row: 2, column: "Shade code", message: "Shade code can be at most 20 characters" },
    ]);
    expect(
      shop.imports.commitShades({ previewId: preview.previewId, excludeErrorRows: true }),
    ).toEqual({
      shadesCreated: 1,
      formulasCreated: 1,
    });
  });

  it("plans 3,000 new shades against a 6,000-shade populated brand well within budget and keeps exact-match precedence", () => {
    const newRows = Array.from(
      { length: 3_000 },
      (_unused, index) => `NEW-${index + 1},New Shade ${index + 1},Royale,Pastel,4 L,Blue,5`,
    );
    const csv = [
      "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml",
      "ab12,Updated Aqua,Royale,Pastel,4 L,Blue,11",
      ...newRows,
    ].join("\n");
    const shop = shadeImportShop(csv);
    const brandId = (
      shop.testDb.sqlite.prepare("select id from brand where name = 'Asian Paints'").get() as {
        id: string;
      }
    ).id;
    const now = Date.now();
    const insertExisting = shop.testDb.sqlite.prepare(
      `insert into tint_shade (id, business_id, shop_id, created_at, updated_at, brand_id, shade_code, shade_name, source)
       values (?, ?, ?, ?, ?, ?, ?, ?, 'library')`,
    );
    shop.testDb.sqlite.transaction(() => {
      insertExisting.run(
        "shade-legacy-ab12",
        shop.testDb.ctx.businessId,
        shop.testDb.ctx.shopId,
        now - 1000,
        now - 1000,
        brandId,
        "ab12",
        "Legacy Aqua",
      );
      insertExisting.run(
        "shade-exact-AB12",
        shop.testDb.ctx.businessId,
        shop.testDb.ctx.shopId,
        now,
        now,
        brandId,
        "AB12",
        "Exact Aqua",
      );
      for (let index = 0; index < 5_998; index += 1) {
        insertExisting.run(
          `existing-shade-${index}`,
          shop.testDb.ctx.businessId,
          shop.testDb.ctx.shopId,
          now + index,
          now + index,
          brandId,
          `OLD-${index}`,
          `Existing Shade ${index}`,
        );
      }
    })();

    const startedMs = Date.now();
    const preview = shop.imports.previewShades({ filePath: "shades.csv" });
    const previewMs = Date.now() - startedMs;

    expect(preview).toMatchObject({ shadesOk: 3_001, newShades: 3_000, newVersions: 1 });
    expect(previewMs).toBeLessThan(10_000);

    const committed = shop.imports.commitShades({ previewId: preview.previewId });
    expect(committed).toEqual({ shadesCreated: 3_000, formulasCreated: 3_001 });

    // Exact-match precedence: formula attached to shade-exact-AB12, not older legacy ab12
    const attachedShadeIds = (
      shop.testDb.sqlite
        .prepare(
          "select shade_id as shadeId from tint_formula where shade_id in ('shade-legacy-ab12', 'shade-exact-AB12')",
        )
        .all() as { shadeId: string }[]
    ).map((row) => row.shadeId);
    expect(attachedShadeIds).toEqual(["shade-exact-AB12"]);
  });
});
