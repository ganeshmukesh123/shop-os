import { CoreError } from "@shopos/core";
import { shadeImportShop } from "../../../../tests/helpers/shadeImportShop";
import { MergeService } from "../merge";

/**
 * Spec 002 FR-013 (PRD FR-TNT-002), owner decisions C and 3A: a shade file's Brand cell names the
 * base paint product; the shade takes that product family's brand and never makes a brand; one
 * brand's code is one shade, with a formula per base can; nothing saved half.
 */
const HEADER = "Shade code,Shade name,Brand,Base type,Pack,Colorant,ml";
const SKY_BLUE_CSV = `${HEADER}\nSB-01,Sky Blue,Royale,Pastel,4 L,Blue,12.5`;

type Shop = ReturnType<typeof shadeImportShop>;

/** Another base paint family with a Pastel 4 L can, like Royale's (tests/helpers/tintShop). */
const addBaseFamily = (shop: Shop, name: string, brandId: string | null) =>
  shop.families.create({
    family: {
      name,
      kind: "base_paint",
      spec: {},
      axisKeys: ["base_type", "pack_size"],
      ...(brandId ? { brandId } : {}),
    },
    variants: [
      {
        axes: { base_type: "Pastel", pack_size: "4 L" },
        baseUom: "pcs",
        allowDecimal: false,
        sellingPricePaise: 145_000,
        purchasePricePaise: 110_000,
        openingQtyMilli: 0,
        petroleumClass: "B",
        declaredQtyMilli: 4_000,
        declaredUom: "litre",
        sealedPackOnly: true,
        isSerialTracked: false,
      },
    ],
  }).family;

const commitFile = (shop: Shop) =>
  shop.imports.commitShades({
    previewId: shop.imports.previewShades({ filePath: "shades.csv" }).previewId,
  });

const codeOf = (action: () => unknown) => {
  try {
    action();
  } catch (caughtError) {
    if (caughtError instanceof CoreError) return caughtError.code;
    throw caughtError;
  }
  return undefined;
};

describe("ImportService shades and brands (owner decision C)", () => {
  it("saves SB-01 for Royale under Royale's brand Asian Paints and makes no brand Royale", () => {
    const shop = shadeImportShop(SKY_BLUE_CSV);

    commitFile(shop);

    expect(shop.tints.searchShades({ query: "sky" }).shades).toEqual([
      expect.objectContaining({ shadeCode: "SB-01", brandId: shop.brandId }),
    ]);
    const brandNames = shop.catalogue.listBrands().brands.map((brand) => brand.name);
    expect(brandNames).toEqual(["Asian Paints"]);
  });

  it("reports a base paint with no brand on the shade's first row and leaves the shade out", () => {
    const shop = shadeImportShop(SKY_BLUE_CSV, { royaleBrand: null });

    const preview = shop.imports.previewShades({ filePath: "shades.csv" });

    expect(preview).toMatchObject({ shadesOk: 0, formulasOk: 0 });
    expect(preview.errors).toEqual([
      { row: 2, column: "Brand", message: "Royale has no brand. Set its brand on the item first." },
    ]);
  });

  it("lists a shade the brand's library already has the second time, and saves it once", () => {
    const shop = shadeImportShop(SKY_BLUE_CSV);
    commitFile(shop);

    const again = shop.imports.previewShades({ filePath: "shades.csv" });

    expect(again.errors).toEqual([
      {
        row: 2,
        column: "Shade code",
        message: "Asian Paints SB-01 is already in the shade library",
      },
    ]);
    shop.imports.commitShades({ previewId: again.previewId, excludeErrorRows: true });
    expect(shop.tints.searchShades({ query: "sky" }).shades).toHaveLength(1);
  });

  it("reports two base paints sharing the file's product name, never taking the first", () => {
    const shop = shadeImportShop(SKY_BLUE_CSV);
    const gloss = addBaseFamily(shop, "Royale Gloss", shop.brandId);
    // Family names are unique when saved; data from before that rule can still share one
    shop.testDb.sqlite.prepare("update item_family set name = 'Royale' where id = ?").run(gloss.id);

    const preview = shop.imports.previewShades({ filePath: "shades.csv" });

    expect(preview).toMatchObject({ shadesOk: 0, formulasOk: 0 });
    expect(preview.errors).toEqual([
      { row: 2, column: "Brand", message: "Two base paints are called Royale. Rename one of them" },
    ]);
  });
});

describe("ImportService shades of one brand across products (owner decision 3A)", () => {
  it("makes Asian Paints SB-01 for Royale and Apcolite one shade with a formula per can", () => {
    const shop = shadeImportShop(`${SKY_BLUE_CSV}\nSB-01,Sky Blue,Apcolite,Pastel,4 L,Black,2`);
    const apcolite = addBaseFamily(shop, "Apcolite", shop.brandId);

    const preview = shop.imports.previewShades({ filePath: "shades.csv" });
    shop.imports.commitShades({ previewId: preview.previewId });

    expect(preview).toMatchObject({ shadesOk: 1, formulasOk: 2, errors: [] });
    const [skyBlue] = shop.tints.searchShades({ query: "sky" }).shades;
    const apcoliteCan = shop.families.get({ id: apcolite.id }).variants[0]!;
    const resolved = shop.tints.resolve({
      productFamilyId: apcolite.id,
      shadeId: skyBlue!.id,
      packVariantId: apcoliteCan.id,
    });
    expect(resolved.lines.map(({ name, qtyMilli }) => [name, qtyMilli])).toEqual([
      ["Black", 2_000],
    ]);
  });

  it("reports SB-01 named differently by Royale and Apcolite, and saves neither", () => {
    const shop = shadeImportShop(`${SKY_BLUE_CSV}\nSB-01,Sea Blue,Apcolite,Pastel,4 L,Black,2`);
    addBaseFamily(shop, "Apcolite", shop.brandId);

    const preview = shop.imports.previewShades({ filePath: "shades.csv" });

    expect(preview).toMatchObject({ shadesOk: 0, formulasOk: 0 });
    expect(preview.errors).toEqual([
      {
        row: 3,
        column: "Shade name",
        message: 'Shade SB-01 is "Sky Blue" on row 2. Give the shade one name',
      },
    ]);
  });
});

describe("ImportService shades commit re-checks the shop (spec 002 FR-013)", () => {
  it("refuses the commit when the Pastel 4 L can was merged after the preview, saving nothing", () => {
    const shop = shadeImportShop(SKY_BLUE_CSV);
    const preview = shop.imports.previewShades({ filePath: "shades.csv" });
    new MergeService(shop.testDb.db, shop.testDb.ctx).merge({
      survivorId: shop.white1l.id,
      mergedId: shop.pastel4l.id,
      reason: "Same can",
    });

    expect(codeOf(() => shop.imports.commitShades({ previewId: preview.previewId }))).toBe(
      "PREVIEW_EXPIRED",
    );
    expect(shop.tints.searchShades({ query: "" }).shades).toEqual([]);
  });
});
