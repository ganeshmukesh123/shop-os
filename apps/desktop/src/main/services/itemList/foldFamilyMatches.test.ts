import type { IItemListFamilyRow, IItemListItemRow } from "@shopos/core";
import { foldFamilyMatches } from "./foldFamilyMatches";

const item = (id: string, familyId: string): IItemListItemRow => ({
  kind: "item",
  id,
  name: id,
  itemCode: `ITM-${id}`,
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 32_000,
  stockMilli: 6_000,
  isActive: true,
  needsCorrection: false,
  familyId,
});

const APEX: IItemListFamilyRow = {
  kind: "family",
  familyId: "family-apex",
  name: "Apex Exterior Emulsion",
  axes: [],
  itemCount: 3,
  minPricePaise: 32_000,
  maxPricePaise: 38_000,
  stockMilli: 18_000,
  unit: "pcs",
  needsCorrectionCount: 0,
  matchedVariantId: null,
};

describe("foldFamilyMatches (spec 021 research D2)", () => {
  it("turns the first match inside a family into the family row, pointing at that item", () => {
    const rows = foldFamilyMatches(
      [item("apx2", "family-apex"), item("anchor", "family-anchor"), item("apx1", "family-apex")],
      new Map([[APEX.familyId, APEX]]),
    );

    expect(rows).toEqual([{ ...APEX, matchedVariantId: "apx2" }, item("anchor", "family-anchor")]);
  });

  it("keeps an item whose family has no family row", () => {
    expect(foldFamilyMatches([item("anchor", "family-anchor")], new Map())).toEqual([
      item("anchor", "family-anchor"),
    ]);
  });
});
