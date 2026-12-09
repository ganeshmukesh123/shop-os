import type { IItemListItemRow, IItemListRow } from "@shopos/core";
import { itemRowsOf, toListedItem } from "./listedItems";

const TEFLON_TAPE: IItemListItemRow = {
  kind: "item",
  id: "item-tape",
  name: "Teflon Tape",
  itemCode: "ITM-0004",
  unit: "pcs",
  allowsDecimal: false,
  pricePaise: 1_500,
  stockMilli: -2_000,
  isActive: false,
  needsCorrection: true,
  familyId: "family-tape",
};

const APEX_FAMILY: IItemListRow = {
  kind: "family",
  familyId: "family-apex",
  name: "Apex Exterior Emulsion",
  axes: [],
  itemCount: 6,
  minPricePaise: 32_000,
  maxPricePaise: 142_000,
  stockMilli: 30_000,
  unit: "pcs",
  needsCorrectionCount: 0,
  matchedVariantId: null,
};

describe("listed items (spec 021)", () => {
  it("turns an item row into the Item the row actions take", () => {
    expect(toListedItem(TEFLON_TAPE)).toEqual({
      id: "item-tape",
      name: "Teflon Tape",
      unit: "pcs",
      allowsDecimal: false,
      pricePaise: 1_500,
      stockMilli: -2_000,
      active: false,
      needsCorrection: true,
      familyId: "family-tape",
    });
  });

  it("leaves out family rows", () => {
    expect(itemRowsOf([APEX_FAMILY, TEFLON_TAPE]).map((row) => row.id)).toEqual(["item-tape"]);
  });
});
