import type { IItemListItemRow } from "@shopos/core";
import { toListedItem } from "./listedItems";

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
});
