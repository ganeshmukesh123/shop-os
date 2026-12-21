import { describe, expect, it } from "vitest";
import {
  describeEditSummary,
  diffFamilyEdit,
  unitLockReason,
  type IFamilyEditState,
} from "../../src/catalogue/familyEdit";
import { CoreError } from "../../src/errors";

/** Spec 021 T037 (data-model "Family edit: from form to save", research D4, D5). */
const SAVED: IFamilyEditState = {
  family: { name: "Apex Exterior Emulsion", categoryId: "cat-paint", brandId: null, spec: {} },
  items: [
    { variantId: "apx1-4", pricePaise: 34_500, hsnCode: "3209", isActive: true },
    { variantId: "apx2-4", pricePaise: 36_000, hsnCode: "3209", isActive: true },
    { variantId: "apx99-4", pricePaise: 40_000, hsnCode: null, isActive: false },
  ],
};

const draftOf = (changes: Partial<IFamilyEditState> = {}) => ({
  ...SAVED,
  ...changes,
  newItems: [],
});

const withItem = (variantId: string, change: object) =>
  SAVED.items.map((item) => (item.variantId === variantId ? { ...item, ...change } : item));

describe("diffFamilyEdit", () => {
  it("finds nothing in a draft that is as saved", () => {
    const diff = diffFamilyEdit(SAVED, draftOf());

    expect(diff).toEqual({
      familyChanged: false,
      familyChanges: {},
      priceChanges: [],
      deactivated: [],
      reactivated: [],
      hsnChanges: [],
      newItems: [],
    });
    expect(describeEditSummary(diff).hasChanges).toBe(false);
  });

  it("lists a price change with the old and new price", () => {
    const diff = diffFamilyEdit(
      SAVED,
      draftOf({ items: withItem("apx1-4", { pricePaise: 36_000 }) }),
    );

    expect(diff.priceChanges).toEqual([
      { variantId: "apx1-4", wasPaise: 34_500, nowPaise: 36_000 },
    ]);
  });

  it("does not count a price typed back to its old value", () => {
    const diff = diffFamilyEdit(
      SAVED,
      draftOf({ items: withItem("apx1-4", { pricePaise: 34_500 }) }),
    );

    expect(diff.priceChanges).toEqual([]);
  });

  it("splits ticks into deactivated and reactivated, and sees an HSN change", () => {
    const items = SAVED.items.map((item) => ({ ...item, isActive: item.isActive === false }));
    const changedItems = items.map((item) =>
      item.variantId === "apx2-4" ? { ...item, hsnCode: "320890" } : item,
    );

    const diff = diffFamilyEdit(SAVED, draftOf({ items: changedItems }));

    expect(diff.deactivated).toEqual(["apx1-4", "apx2-4"]);
    expect(diff.reactivated).toEqual(["apx99-4"]);
    expect(diff.hsnChanges).toEqual([{ variantId: "apx2-4", hsnCode: "320890" }]);
  });

  it("keeps only the family details that changed, trimming the name", () => {
    const whitespaceOnly = { ...SAVED.family, name: "  Apex Exterior Emulsion " };
    expect(diffFamilyEdit(SAVED, draftOf({ family: whitespaceOnly })).familyChanged).toBe(false);

    const family = {
      ...SAVED.family,
      name: "  Apex Ultima ",
      brandId: "brand-asian",
      spec: { finish: "Matt" },
    };

    const diff = diffFamilyEdit(SAVED, draftOf({ family }));

    expect(diff.familyChanged).toBe(true);
    expect(diff.familyChanges).toEqual({
      name: "Apex Ultima",
      brandId: "brand-asian",
      spec: { finish: "Matt" },
    });
  });

  it("refuses an item that is not in the family or listed twice, naming its row and field", () => {
    const foreignItems = [
      ...SAVED.items,
      { variantId: "pipe-1", pricePaise: 1, hsnCode: null, isActive: true },
    ];
    const refuseForeign = () => diffFamilyEdit(SAVED, draftOf({ items: foreignItems }));
    expect(refuseForeign).toThrow(CoreError);
    expect(refuseForeign).toThrow(
      expect.objectContaining({
        code: "NOT_FOUND",
        details: { rowKey: "pipe-1", field: "variantId" },
      }),
    );

    const duplicateItems = [...SAVED.items, { ...SAVED.items[0]!, pricePaise: 35_000 }];
    const refuseDuplicate = () => diffFamilyEdit(SAVED, draftOf({ items: duplicateItems }));
    expect(refuseDuplicate).toThrow(
      expect.objectContaining({
        code: "INVALID_FIELD",
        details: { rowKey: "apx1-4", field: "variantId" },
      }),
    );
  });
});

describe("describeEditSummary", () => {
  it("counts each kind of change: 1 price changed · 1 deactivated · 3 new", () => {
    const newItem = { axes: { base_type: "APX1", pack_size: "10 L" }, pricePaise: 145_000 };
    const items = withItem("apx1-4", { pricePaise: 36_000 }).map((item) =>
      item.variantId === "apx2-4" ? { ...item, isActive: false } : item,
    );

    const summary = describeEditSummary(
      diffFamilyEdit(SAVED, { ...SAVED, items, newItems: [newItem, newItem, newItem] }),
    );

    expect(summary).toEqual({
      hasChanges: true,
      pricesChanged: 1,
      deactivated: 1,
      reactivated: 0,
      newItems: 3,
      otherChanges: 0,
    });
  });

  it("counts a renamed family and an HSN change as other changes", () => {
    const family = { ...SAVED.family, name: "Apex Ultima" };
    const items = withItem("apx1-4", { hsnCode: "320890" });

    const summary = describeEditSummary(diffFamilyEdit(SAVED, draftOf({ family, items })));

    expect(summary).toMatchObject({ hasChanges: true, otherChanges: 2 });
  });
});

describe("unitLockReason (research D5)", () => {
  it("says the items already have stock or bills in the unit", () => {
    expect(unitLockReason({ hasStock: true, hasBills: false })).toBe("stockAndBills");
    expect(unitLockReason({ hasStock: false, hasBills: true })).toBe("stockAndBills");
  });

  it("says the unit was set when the family was made, when nothing uses it yet", () => {
    expect(unitLockReason({ hasStock: false, hasBills: false })).toBe("setAtCreation");
  });
});
