import type Database from "better-sqlite3";
import { TINTING_ITEM_CODE, TINTING_SYSTEM_KEY } from "@shopos/core";
import { openDatabase } from "../../src/main/db/connection";
import { DuplicateCandidateRepository } from "../../src/main/repositories/DuplicateCandidateRepository";
import { FamilyRepository } from "../../src/main/repositories/FamilyRepository";
import { FamilyRowRepository } from "../../src/main/repositories/FamilyRowRepository";
import { ImportRepository } from "../../src/main/repositories/ImportRepository";
import { ItemListRepository } from "../../src/main/repositories/ItemListRepository";
import { ItemRepository } from "../../src/main/repositories/ItemRepository";
import { SearchSourceRepository } from "../../src/main/repositories/SearchSourceRepository";
import { insertCatalogueRow } from "../helpers/catalogueRows";
import { migrationsFolderUpTo } from "../helpers/migrationsUpTo";
import { createTestDb, MIGRATIONS } from "../helpers/testDb";
import { createDatabaseFileAtMigration0004WithOneBill } from "../helpers/upgradeFixture";

/**
 * Spec 020 T018 (migration 0026): upgrade safety (SC-005), Tinting seed parity (research D5),
 * partial unique index on system_key, bill_line_machine_tint_values trigger, and list hiding.
 */
const MIGRATIONS_BEFORE_020 = 26; // 0000 through 0025

const MACHINE_TINT_NULL_COLUMNS = {
  tint_shade_id: null,
  tint_shade_brand: null,
  tint_shade_code: null,
  tint_shade_name: null,
};

const allRows = (sqlite: Database.Database, table: string) =>
  sqlite.prepare(`select * from ${table} order by id`).all() as Record<string, unknown>[];

const tintingSeedRow = (sqlite: Database.Database) =>
  sqlite
    .prepare(
      `select f.name as familyName, f.kind as familyKind, v.item_code as itemCode,
              v.display_name as displayName, v.base_uom as baseUom, v.allow_decimal as allowDecimal,
              v.selling_price_paise as sellingPricePaise, v.stock_milli as stockMilli,
              v.is_active as isActive, v.system_key as systemKey
       from item_variant v join item_family f on f.id = v.family_id
       where v.system_key = ?`,
    )
    .get(TINTING_SYSTEM_KEY);

function upgradeAcross020(options: { cancelledAt?: string } = {}) {
  const databasePath = createDatabaseFileAtMigration0004WithOneBill(options);
  const before020 = openDatabase(databasePath, {
    migrationsFolder: migrationsFolderUpTo(MIGRATIONS_BEFORE_020),
  }).sqlite;
  const snapshot = {
    bills: allRows(before020, "bill"),
    lines: allRows(before020, "bill_line"),
    tenders: allRows(before020, "bill_tender"),
    movements: allRows(before020, "stock_movement"),
  };
  before020.close();
  const after020 = openDatabase(databasePath, { migrationsFolder: MIGRATIONS }).sqlite;
  return { snapshot, after020 };
}

describe("migration 0026 upgrade and Tinting seed parity (spec 020 T018)", () => {
  it.each([
    ["a posted bill", {}],
    ["a cancelled bill", { cancelledAt: "2026-11-16T10:00:00.000Z" }],
  ])("leaves every existing bill, line, tender and movement unchanged with %s", (_label, opts) => {
    const { snapshot, after020 } = upgradeAcross020(opts);

    expect(allRows(after020, "bill")).toEqual(snapshot.bills);
    expect(allRows(after020, "bill_line")).toEqual(
      snapshot.lines.map((lineRow) => ({ ...lineRow, ...MACHINE_TINT_NULL_COLUMNS })),
    );
    expect(allRows(after020, "bill_tender")).toEqual(snapshot.tenders);
    expect(allRows(after020, "stock_movement")).toEqual(snapshot.movements);
    expect(after020.pragma("foreign_key_check")).toEqual([]);
    expect(after020.pragma("integrity_check")).toEqual([{ integrity_check: "ok" }]);
  });

  it("produces identical Tinting family and variant rows from fresh seed and migration 0026", () => {
    const freshDb = createTestDb().sqlite;
    const { after020 } = upgradeAcross020();
    const expected = {
      familyName: "Tinting",
      familyKind: "general",
      itemCode: TINTING_ITEM_CODE,
      displayName: "Tinting",
      baseUom: "pcs",
      allowDecimal: 0,
      sellingPricePaise: 0,
      stockMilli: 0,
      isActive: 1,
      systemKey: TINTING_SYSTEM_KEY,
    };

    expect(tintingSeedRow(freshDb)).toEqual(expected);
    expect(tintingSeedRow(after020)).toEqual(expected);
  });

  it("enforces item_variant_system_key_uq while allowing many null system_key items", () => {
    const { sqlite } = createTestDb();
    const familyId = insertCatalogueRow(sqlite, "item_family", { name: "Extra", kind: "general" });

    expect(() =>
      insertCatalogueRow(sqlite, "item_variant", {
        family_id: familyId,
        item_code: "SYS-TINTING-2",
        display_name: "Tinting copy",
        base_uom: "pcs",
        selling_price_paise: 0,
        axis_signature: "copy",
        system_key: TINTING_SYSTEM_KEY,
      }),
    ).toThrow(/UNIQUE/);

    expect(() =>
      insertCatalogueRow(sqlite, "item_variant", {
        family_id: familyId,
        item_code: "ITM-0001",
        display_name: "Pipe A",
        base_uom: "pcs",
        selling_price_paise: 10_000,
        axis_signature: "a",
      }),
    ).not.toThrow();
    expect(() =>
      insertCatalogueRow(sqlite, "item_variant", {
        family_id: familyId,
        item_code: "ITM-0002",
        display_name: "Pipe B",
        base_uom: "pcs",
        selling_price_paise: 12_000,
        axis_signature: "b",
      }),
    ).not.toThrow();
  });
});

describe("bill_line_machine_tint_values trigger (spec 020 T018)", () => {
  function setupBillAndShade() {
    const { after020: sqlite } = upgradeAcross020();
    const billId = (sqlite.prepare("select id from bill").get() as { id: string }).id;
    const variantId = (
      sqlite.prepare("select id from item_variant where system_key is null").get() as { id: string }
    ).id;
    const shadeId = insertCatalogueRow(sqlite, "tint_shade", {
      shade_code: "7241",
      shade_name: "Magnolia Mist",
      source: "library",
    });
    const formulaId = insertCatalogueRow(sqlite, "tint_formula", {
      shade_id: shadeId,
      base_variant_id: variantId,
      version: 1,
    });
    const baseLine = {
      bill_id: billId,
      variant_id: variantId,
      item_name_snapshot: "Apex Ultima 4L",
      unit_snapshot: "pcs",
      qty_base_milli: 1_000,
      unit_price_paise: 145_000,
      line_discount_paise: 0,
      amount_paise: 145_000,
    };
    return { sqlite, shadeId, formulaId, baseLine };
  }

  it("accepts a valid machine-tinted bill line (all 4 shade fields, non-returnable, null cost)", () => {
    const { sqlite, shadeId, baseLine } = setupBillAndShade();

    expect(() =>
      insertCatalogueRow(sqlite, "bill_line", {
        ...baseLine,
        line_no: 2,
        is_returnable: 0,
        cost_paise: null,
        tint_shade_id: shadeId,
        tint_shade_brand: "Asian Paints",
        tint_shade_code: "7241",
        tint_shade_name: "Magnolia Mist",
      }),
    ).not.toThrow();
  });

  it("rejects partial shade columns, formula+machine overlap, returnable=1, or non-null cost", () => {
    const { sqlite, shadeId, formulaId, baseLine } = setupBillAndShade();
    const validTint = {
      is_returnable: 0,
      cost_paise: null,
      tint_shade_id: shadeId,
      tint_shade_brand: "Asian Paints",
      tint_shade_code: "7241",
      tint_shade_name: "Magnolia Mist",
    };

    const insertLine = (lineNo: number, overrides: Record<string, unknown>) => () =>
      insertCatalogueRow(sqlite, "bill_line", { ...baseLine, line_no: lineNo, ...overrides });

    expect(insertLine(2, { tint_shade_brand: "Asian Paints" })).toThrow(/machine-tint/);
    expect(insertLine(3, { ...validTint, tint_shade_brand: "   " })).toThrow(/machine-tint/);
    expect(insertLine(4, { ...validTint, tint_shade_name: null })).toThrow(/machine-tint/);
    expect(insertLine(5, { ...validTint, tint_formula_id: formulaId })).toThrow(/machine-tint/);
    expect(insertLine(6, { ...validTint, is_returnable: 1 })).toThrow(/machine-tint/);
    expect(insertLine(7, { ...validTint, cost_paise: 10_000 })).toThrow(/machine-tint/);
  });
});

describe("Tinting system item hidden from all shop list reads (spec 020 T018)", () => {
  it("never appears in item list, tiles, family rows, search, duplicate candidates, or import", () => {
    const { db, ctx } = createTestDb();
    const itemRepo = new ItemRepository(db, ctx);
    const listRepo = new ItemListRepository(db, ctx);
    const familyRowRepo = new FamilyRowRepository(db, ctx);
    const searchRepo = new SearchSourceRepository(db, ctx);
    const duplicateRepo = new DuplicateCandidateRepository(db, ctx);
    const importRepo = new ImportRepository(db, ctx);
    const familyRepo = new FamilyRepository(db, ctx);

    expect(itemRepo.nextItemCode()).toBe("ITM-0001");
    expect(itemRepo.list({ limit: 50, offset: 0, includeInactive: true })).toEqual({
      items: [],
      total: 0,
    });
    expect(itemRepo.findActiveByName("Tinting")).toEqual([]);
    expect(listRepo.countTiles()).toEqual({
      allActive: 0,
      needsCorrection: 0,
      families: 0,
      inactive: 0,
    });
    expect(listRepo.listItemRows({ tile: "allActive", limit: 50, offset: 0 }).rows).toEqual([]);
    expect(familyRowRepo.listFamilyRows({ tile: "allActive", limit: 50, offset: 0 }).rows).toEqual(
      [],
    );
    expect(searchRepo.entries()).toEqual([]);
    expect(duplicateRepo.candidatesFor("Tinting", null)).toEqual([]);
    expect([...importRepo.existing().keys]).toEqual([]);
    expect(familyRepo.hasFamilyNamed("Tinting")).toBe(false);
  });
});
