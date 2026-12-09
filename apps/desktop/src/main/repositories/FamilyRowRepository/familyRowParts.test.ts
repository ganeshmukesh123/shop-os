import { countAxisValues, toFamilyRow, type IFamilyAggregate } from "./familyRowParts";

/** Spec 021 T024: the pure parts of a family row. */
const APEX: IFamilyAggregate = {
  familyId: "family-apex",
  name: "Apex Exterior Emulsion",
  axisKeysJson: JSON.stringify(["base_type", "pack_size"]),
  itemCount: 3,
  minPricePaise: 32_000,
  maxPricePaise: 38_000,
  needsCorrectionCount: 1,
};

describe("countAxisValues", () => {
  it("counts each attribute's different values per family: 3 bases, 1 size", () => {
    const counts = countAxisValues([
      { familyId: "family-apex", axesJson: '{"base_type":"APX1","pack_size":"1 L"}' },
      { familyId: "family-apex", axesJson: '{"base_type":"APX2","pack_size":"1 L"}' },
      { familyId: "family-apex", axesJson: '{"base_type":"APX99","pack_size":"1 L"}' },
      { familyId: "family-pipe", axesJson: '{"size":"1 in"}' },
    ]);

    expect(counts).toEqual(
      new Map([
        [
          "family-apex",
          new Map([
            ["base_type", 3],
            ["pack_size", 1],
          ]),
        ],
        ["family-pipe", new Map([["size", 1]])],
      ]),
    );
  });

  it("gives nothing for no items", () => {
    expect(countAxisValues([])).toEqual(new Map());
  });
});

describe("toFamilyRow", () => {
  it("lists attributes in the family's grid order and adds stock in one unit", () => {
    const valueCounts = new Map([
      ["pack_size", 1],
      ["base_type", 3],
    ]);

    const familyRow = toFamilyRow(APEX, valueCounts, [
      { stockMilli: 6_000, unit: "pcs" },
      { stockMilli: 12_000, unit: "pcs" },
    ]);

    expect(familyRow).toEqual({
      kind: "family",
      familyId: "family-apex",
      name: "Apex Exterior Emulsion",
      axes: [
        { key: "base_type", valueCount: 3 },
        { key: "pack_size", valueCount: 1 },
      ],
      itemCount: 3,
      minPricePaise: 32_000,
      maxPricePaise: 38_000,
      stockMilli: 18_000,
      unit: "pcs",
      needsCorrectionCount: 1,
      matchedVariantId: null,
    });
  });

  it("gives 0 values for an attribute no item uses, and no stock for mixed units", () => {
    const familyRow = toFamilyRow(APEX, new Map([["base_type", 3]]), [
      { stockMilli: 6_000, unit: "pcs" },
      { stockMilli: 4_000, unit: "litre" },
    ]);

    expect(familyRow).toMatchObject({
      axes: [
        { key: "base_type", valueCount: 3 },
        { key: "pack_size", valueCount: 0 },
      ],
      stockMilli: null,
      unit: null,
    });
  });
});
