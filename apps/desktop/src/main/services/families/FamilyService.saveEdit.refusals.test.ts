import { buildAxisSignature } from "@shopos/core";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { MergeService } from "../merge/MergeService";
import { apexShop, refusalOf, snapshotOf, tenLitre } from "./saveEditFixture";

/** Spec 021 T040 (c, d), T041: each refusal names its row and leaves nothing saved (FR-017). */
afterEach(() => {
  vi.restoreAllMocks();
});

describe("FamilyService.saveEdit refusals (spec 021 US4)", () => {
  it("refuses a combination the family has, naming it, and rolls back the rest", () => {
    const { testDb, families, familyId, apx1 } = apexShop();
    const before = snapshotOf(testDb);
    const existingFourLitre = {
      ...tenLitre("APX2"),
      axes: { base_type: "APX2", pack_size: "4 L" },
    };

    const refusal = refusalOf(() =>
      families.saveEdit({
        familyId,
        family: { name: "Apex Ultima" },
        itemChanges: [{ variantId: apx1.id, pricePaise: 36_000 }],
        newItems: [tenLitre("APX1"), existingFourLitre],
      }),
    );

    expect(refusal?.code).toBe("DUPLICATE_SIGNATURE");
    expect(refusal?.details).toEqual({
      rowKey: buildAxisSignature(existingFourLitre.axes),
      field: "axes",
    });
    expect(snapshotOf(testDb)).toEqual(before);
  });

  it("refuses the same new combination twice", () => {
    const { families, familyId } = apexShop();

    const refusal = refusalOf(() =>
      families.saveEdit({ familyId, newItems: [tenLitre("APX1"), tenLitre("apx1 ")] }),
    );

    expect(refusal?.code).toBe("DUPLICATE_SIGNATURE");
  });

  it("refuses a rename to another family's name, saving nothing", () => {
    const { testDb, families, familyId, apx1 } = apexShop();
    const before = snapshotOf(testDb);

    const refusal = refusalOf(() =>
      families.saveEdit({
        familyId,
        family: { name: "Royale" },
        itemChanges: [{ variantId: apx1.id, pricePaise: 36_000 }],
      }),
    );

    expect(refusal?.code).toBe("DUPLICATE_NAME");
    expect(snapshotOf(testDb)).toEqual(before);
  });

  it("refuses to reactivate a merged item, naming it", () => {
    const { testDb, search, families, familyId, apx1, apx2 } = apexShop();
    new MergeService(testDb.db, testDb.ctx, search).merge({
      survivorId: apx1.id,
      mergedId: apx2.id,
      reason: "Entered twice",
    });
    const before = snapshotOf(testDb);

    const refusal = refusalOf(() =>
      families.saveEdit({ familyId, itemChanges: [{ variantId: apx2.id, isActive: true }] }),
    );

    expect(refusal?.code).toBe("MERGED");
    expect(refusal?.details).toEqual({ rowKey: apx2.id, field: "isActive" });
    expect(snapshotOf(testDb)).toEqual(before);
  });

  it("refuses an item of another family and a family that is not there", () => {
    const { families, familyId } = apexShop();

    const foreign = refusalOf(() =>
      families.saveEdit({ familyId, itemChanges: [{ variantId: "royale-pastel", pricePaise: 1 }] }),
    );
    const missing = refusalOf(() => families.saveEdit({ familyId: "no-such-family" }));

    expect(foreign?.code).toBe("NOT_FOUND");
    expect(foreign?.details).toEqual({ rowKey: "royale-pastel" });
    expect(missing?.code).toBe("NOT_FOUND");
  });

  it("refuses part of a piece as opening stock, naming the new row", () => {
    const { testDb, families, familyId } = apexShop();
    const before = snapshotOf(testDb);
    const halfPiece = tenLitre("APX1", 1_500);

    const refusal = refusalOf(() => families.saveEdit({ familyId, newItems: [halfPiece] }));

    expect(refusal?.code).toBe("INVALID_QUANTITY");
    expect(refusal?.details).toEqual({
      rowKey: buildAxisSignature(halfPiece.axes),
      field: "openingQtyMilli",
    });
    expect(snapshotOf(testDb)).toEqual(before);
  });

  it("leaves the database as it was when a write fails after the item changes", () => {
    const { testDb, families, familyId, apx1 } = apexShop();
    const before = snapshotOf(testDb);
    vi.spyOn(FamilyRepository.prototype, "insertVariant").mockImplementation(() => {
      throw new Error("disk full");
    });

    const save = () =>
      families.saveEdit({
        familyId,
        family: { name: "Apex Ultima" },
        itemChanges: [{ variantId: apx1.id, pricePaise: 36_000 }],
        newItems: [tenLitre("APX1", 2_000)],
      });

    expect(save).toThrow("disk full");
    expect(snapshotOf(testDb)).toEqual(before);
  });
});
