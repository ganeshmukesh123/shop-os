import { CoreError, type NewVariantInput } from "@shopos/core";
import { createTestDb } from "../../../../tests/helpers/testDb";
import { SearchService } from "../search";
import { FamilyService } from "./FamilyService";

/** Test data for families.saveEdit (spec 021 T039 to T042): Apex Exterior Emulsion in 4 L. */
export const APEX_PRICES_PAISE = { APX1: 34_500, APX2: 36_000, APX99: 40_000 } as const;

const pack = (base: keyof typeof APEX_PRICES_PAISE, size = "4 L"): NewVariantInput => ({
  axes: { base_type: base, pack_size: size },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: APEX_PRICES_PAISE[base],
  hsnCode: "3209",
  openingQtyMilli: 10_000,
  sealedPackOnly: false,
  isSerialTracked: false,
});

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
    variants: [pack("APX1"), pack("APX2"), pack("APX99")],
  });
  families.create({
    family: { name: "Royale", kind: "general", spec: {}, axisKeys: ["base_type"] },
    variants: [{ ...pack("APX1"), axes: { base_type: "Pastel" } }],
  });
  const [apx1, apx2, apx99] = created.variants;
  return {
    testDb,
    search,
    families,
    familyId: created.family.id,
    apx1: apx1!,
    apx2: apx2!,
    apx99: apx99!,
  };
}

/** A new 10 L item of the given base. */
export const tenLitre = (base: string, openingQtyMilli?: number) => ({
  axes: { base_type: base, pack_size: "10 L" },
  pricePaise: 145_000,
  ...(openingQtyMilli === undefined ? {} : { openingQtyMilli }),
});

/** The CoreError an action throws, or undefined when it throws none. */
export function refusalOf(action: () => unknown): CoreError | undefined {
  try {
    action();
  } catch (caughtError) {
    if (caughtError instanceof CoreError) return caughtError;
    throw caughtError;
  }
  return undefined;
}

/** Every row of the tables an edit can touch, to prove a refusal wrote nothing. */
export function snapshotOf(testDb: ReturnType<typeof createTestDb>) {
  const rowsOf = (sql: string) => testDb.sqlite.prepare(sql).all();
  return {
    families: rowsOf("select id, name, updated_at from item_family order by id"),
    variants: rowsOf(
      "select id, selling_price_paise, hsn_code, is_active, stock_milli from item_variant order by id",
    ),
    movements: rowsOf("select id from stock_movement order by id"),
  };
}
