import { CoreError, type FamiliesSaveEditInput, type NewVariantInput } from "@shopos/core";
import { createTestDb } from "./testDb";
import { SearchService } from "../../src/main/services/search";
import { FamilyService } from "../../src/main/services/families/FamilyService";

/** Test data for families.saveEdit (spec 021 T039 to T042): Apex Exterior Emulsion in 4 L. */
const BASE_PACK = {
  baseUom: "pcs",
  allowDecimal: false,
  hsnCode: "3209",
  openingQtyMilli: 10_000,
  sealedPackOnly: false,
  isSerialTracked: false,
} as const;
const pack = (base: string, sellingPricePaise: number): NewVariantInput => ({
  ...BASE_PACK,
  axes: { base_type: base, pack_size: "4 L" },
  sellingPricePaise,
});

export function refusalOf(action: () => unknown): CoreError | undefined {
  try {
    action();
  } catch (caughtError) {
    if (caughtError instanceof CoreError) return caughtError;
    throw caughtError;
  }
  return undefined;
}

/** A shop with Apex (APX1, APX2, APX99 in 4 L, 10 pcs each) and Royale, with real search. */
export function apexShop() {
  const testDb = createTestDb();
  const search = new SearchService(testDb.db, testDb.ctx);
  const families = new FamilyService(testDb.db, testDb.ctx, search);
  const created = families.create({
    family: {
      name: "Apex Exterior Emulsion",
      kind: "general",
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants: [pack("APX1", 34_500), pack("APX2", 36_000), pack("APX99", 40_000)],
  });
  families.create({
    family: { name: "Royale", kind: "general", spec: {}, axisKeys: ["base_type"] },
    variants: [{ ...pack("APX1", 34_500), axes: { base_type: "Pastel" } }],
  });
  const [apx1, apx2, apx99] = created.variants;
  const familyId = created.family.id;
  const refuse = (input: Omit<FamiliesSaveEditInput, "familyId"> & { familyId?: string }) =>
    refusalOf(() => families.saveEdit({ familyId, ...input }));
  return { testDb, search, families, familyId, apx1: apx1!, apx2: apx2!, apx99: apx99!, refuse };
}

export const paintFamily = (families: FamilyService, name: string) =>
  families.create({
    family: { name, kind: "base_paint", spec: {}, axisKeys: ["pack_size"] },
    variants: [
      {
        ...BASE_PACK,
        axes: { pack_size: "1 L" },
        sellingPricePaise: 25_000,
        openingQtyMilli: 5_000,
        petroleumClass: "C",
        declaredQtyMilli: 1_000,
        declaredUom: "L",
        sealedPackOnly: true,
      },
    ],
  });

export const tenLitre = (base: string, openingQtyMilli?: number) => ({
  axes: { base_type: base, pack_size: "10 L" },
  pricePaise: 145_000,
  ...(openingQtyMilli === undefined ? {} : { openingQtyMilli }),
});

export const snapshotOf = (testDb: ReturnType<typeof createTestDb>) => [
  testDb.sqlite.prepare("select id, name, updated_at from item_family order by id").all(),
  testDb.sqlite
    .prepare(
      "select id, selling_price_paise, hsn_code, is_active, stock_milli from item_variant order by id",
    )
    .all(),
  testDb.sqlite.prepare("select id from stock_movement order by id").all(),
];
