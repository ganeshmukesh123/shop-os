import { describeFamilyRow, familyStockTotal } from "../../src/catalogue/familyRowSummary";

/** Spec 021 T023: the family row's second line and its stock total (data-model, research D9). */
const BASE_PAINT = { one: "base paint", many: "base paints" };
const SIZE = { one: "size", many: "sizes" };

describe("describeFamilyRow", () => {
  it("names each attribute with its count: 3 base paints × 2 sizes, 6 items", () => {
    expect(
      describeFamilyRow([
        { label: BASE_PAINT, valueCount: 3 },
        { label: SIZE, valueCount: 2 },
      ]),
    ).toBe("3 base paints × 2 sizes");
  });

  it("uses the word for one when an attribute has a single value", () => {
    expect(describeFamilyRow([{ label: SIZE, valueCount: 1 }])).toBe("1 size");
  });

  it("gives no attribute text for a family without attributes", () => {
    expect(describeFamilyRow([])).toBe("");
  });
});

describe("familyStockTotal", () => {
  it("adds the stock of items that share one unit: 10 + 20 pcs = 30 pcs", () => {
    expect(
      familyStockTotal([
        { stockMilli: 10_000, unit: "pcs" },
        { stockMilli: 20_000, unit: "pcs" },
      ]),
    ).toEqual({ stockMilli: 30_000, unit: "pcs" });
  });

  it("counts stock below zero in the total", () => {
    expect(
      familyStockTotal([
        { stockMilli: 5_000, unit: "litre" },
        { stockMilli: -2_000, unit: "litre" },
      ]),
    ).toEqual({ stockMilli: 3_000, unit: "litre" });
  });

  it("gives no total for mixed units (research D9)", () => {
    expect(
      familyStockTotal([
        { stockMilli: 10_000, unit: "pcs" },
        { stockMilli: 4_000, unit: "litre" },
      ]),
    ).toBeNull();
  });

  it("adds units that differ only in letter case: 10 Pcs + 20 pcs = 30 Pcs", () => {
    expect(
      familyStockTotal([
        { stockMilli: 10_000, unit: "Pcs" },
        { stockMilli: 20_000, unit: "pcs" },
      ]),
    ).toEqual({ stockMilli: 30_000, unit: "Pcs" });
  });

  it("gives no total for no items", () => {
    expect(familyStockTotal([])).toBeNull();
  });
});
