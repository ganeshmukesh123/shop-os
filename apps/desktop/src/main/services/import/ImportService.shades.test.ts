import { CoreError } from "@shopos/core";
import { tintShop } from "../../../../tests/helpers/tintShop";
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

function shadeImport(csv = SHADES_CSV) {
  const shop = tintShop();
  const imports = new ImportService(shop.testDb.db, shop.testDb.ctx, {
    readFile: () => new TextEncoder().encode(csv),
  });
  return { ...shop, imports, tints: new TintService(shop.testDb.db, shop.testDb.ctx) };
}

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
