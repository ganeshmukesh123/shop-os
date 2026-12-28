import { MAX_COMBINATIONS } from "@shopos/core";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { MergeService } from "../merge/MergeService";
import * as fix from "../../../../tests/helpers/saveEditFixture";

/** Spec 021 T040 (c, d), T041: each refusal names its row and leaves nothing saved (FR-017). */
afterEach(() => vi.restoreAllMocks());

describe("FamilyService.saveEdit refusals (spec 021 US4)", () => {
  it("refuses existing or repeated combinations, naming the row, and rolls back", () => {
    const { testDb, apx1, refuse } = fix.apexShop();
    const before = fix.snapshotOf(testDb);
    const existing = { ...fix.tenLitre("APX2"), axes: { base_type: "APX2", pack_size: "4 L" } };
    expect(
      refuse({
        family: { name: "Apex Ultima" },
        itemChanges: [{ variantId: apx1.id, pricePaise: 36_000 }],
        newItems: [fix.tenLitre("APX1"), existing],
      }),
    ).toMatchObject({
      code: "DUPLICATE_SIGNATURE",
      details: { rowKey: "base_type=apx2|pack_size=4 l", field: "axes" },
    });
    expect(fix.snapshotOf(testDb)).toEqual(before);
    expect(refuse({ newItems: [fix.tenLitre("APX1"), fix.tenLitre("apx1 ")] })?.code).toBe(
      "DUPLICATE_SIGNATURE",
    );
  });

  it("refuses duplicate names, duplicate variantIds, foreign items, and missing families", () => {
    const { testDb, apx1, refuse } = fix.apexShop();
    const before = fix.snapshotOf(testDb);
    const change = { variantId: apx1.id, pricePaise: 36_000 };
    expect(refuse({ family: { name: "Royale" }, itemChanges: [change] })?.code).toBe(
      "DUPLICATE_NAME",
    );
    expect(() =>
      refuse({ itemChanges: [change, { variantId: apx1.id, isActive: false }] }),
    ).toThrow(/Each item can be listed once/);
    expect(refuse({ itemChanges: [{ variantId: "royale-pastel", pricePaise: 1 }] })).toMatchObject({
      code: "NOT_FOUND",
      details: { rowKey: "royale-pastel", field: "variantId" },
    });
    expect(refuse({ familyId: "no-such-family" })?.code).toBe("NOT_FOUND");
    expect(fix.snapshotOf(testDb)).toEqual(before);
  });

  it("refuses reactivating a merged item and fractional opening stock on whole-number units", () => {
    const { testDb, search, apx1, apx2, refuse } = fix.apexShop();
    new MergeService(testDb.db, testDb.ctx, search).merge({
      survivorId: apx1.id,
      mergedId: apx2.id,
      reason: "Entered twice",
    });
    const before = fix.snapshotOf(testDb);
    expect(refuse({ itemChanges: [{ variantId: apx2.id, pricePaise: 12300 }] })).toMatchObject({
      code: "MERGED",
      details: { rowKey: apx2.id, field: "pricePaise" },
    });
    expect(refuse({ itemChanges: [{ variantId: apx2.id, hsnCode: "1234" }] })).toMatchObject({
      code: "MERGED",
      details: { rowKey: apx2.id, field: "hsnCode" },
    });
    expect(refuse({ itemChanges: [{ variantId: apx2.id, isActive: true }] })).toMatchObject({
      code: "MERGED",
      details: { rowKey: apx2.id, field: "isActive" },
    });
    expect(refuse({ newItems: [fix.tenLitre("APX1", 1_500)] })).toMatchObject({
      code: "INVALID_QUANTITY",
      details: { rowKey: "base_type=apx1|pack_size=10 l", field: "openingQtyMilli" },
    });
    expect(fix.snapshotOf(testDb)).toEqual(before);
  });

  it("refuses bad axes, over-cap newItems, missing paint declaredQty, and mixed/empty templates", () => {
    const { testDb, families, apx2, refuse } = fix.apexShop();
    const badAxes: Array<Record<string, string>> = [
      { base_type: "APX5" },
      { base_type: "APX5", size: "10 L" },
      { base_type: "APX|5", pack_size: "10 L" },
    ];
    for (const axes of badAxes) {
      expect(refuse({ newItems: [{ axes, pricePaise: 100 }] })).toMatchObject({
        code: "INVALID_FIELD",
        details: { rowKey: "newItems.0", field: "axes" },
      });
    }
    const tooMany = Array.from({ length: MAX_COMBINATIONS + 1 }, (_unused, idx) =>
      fix.tenLitre(`B${idx}`),
    );
    expect(refuse({ newItems: tooMany })?.code).toBe("TOO_MANY_COMBINATIONS");
    const paint = fix.paintFamily(families, "Tractor Paint");
    expect(
      refuse({
        familyId: paint.family.id,
        newItems: [{ axes: { pack_size: "10 L" }, pricePaise: 210_000 }],
      }),
    ).toMatchObject({
      code: "MISSING_PAINT_FIELDS",
      details: { rowKey: "pack_size=10 l", field: "declaredQtyMilli" },
    });
    testDb.sqlite.prepare("update item_variant set base_uom = 'L' where id = ?").run(apx2.id);
    expect(refuse({ newItems: [fix.tenLitre("APX5")] })).toMatchObject({
      code: "INVALID_FIELD",
      details: { field: "newItems" },
    });
    const empty = new FamilyRepository(testDb.db, testDb.ctx).insertFamily({
      name: "Variantless",
      kind: "general",
      categoryId: null,
      brandId: null,
      spec: {},
      axisKeys: ["size"],
    });
    expect(
      families.saveEdit({ familyId: empty.id, family: { name: "Still Empty" } }).family.name,
    ).toBe("Still Empty");
    expect(
      refuse({ familyId: empty.id, newItems: [{ axes: { size: "1 L" }, pricePaise: 100 }] }),
    ).toMatchObject({ code: "INVALID_FIELD", details: { field: "newItems" } });
  });

  it("rolls back completely when a write fails after the item changes", () => {
    const { testDb, families, familyId, apx1 } = fix.apexShop();
    const before = fix.snapshotOf(testDb);
    vi.spyOn(FamilyRepository.prototype, "insertVariant").mockImplementation(() => {
      throw new Error("disk full");
    });
    expect(() =>
      families.saveEdit({
        familyId,
        family: { name: "Apex Ultima" },
        itemChanges: [{ variantId: apx1.id, pricePaise: 36_000 }],
        newItems: [fix.tenLitre("APX1", 2_000)],
      }),
    ).toThrow("disk full");
    expect(fix.snapshotOf(testDb)).toEqual(before);
  });
});
