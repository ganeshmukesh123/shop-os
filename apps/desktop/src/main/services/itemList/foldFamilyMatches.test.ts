import { countItemsByFamily, foldFamilyMatches } from "./foldFamilyMatches";

/** Spec 021 research D2: a match inside a family lists that family once, at its first match. */
const APEX_ITEMS = new Map([
  ["family-apex", 3],
  ["family-anchor", 1],
]);

describe("foldFamilyMatches (spec 021 research D2)", () => {
  it("turns the first match inside a family of 2 or more into the family's entry", () => {
    const listed = foldFamilyMatches(
      [
        { id: "apx2", familyId: "family-apex" },
        { id: "anchor", familyId: "family-anchor" },
        { id: "apx1", familyId: "family-apex" },
      ],
      APEX_ITEMS,
    );

    expect(listed).toEqual([
      { id: "apx2", familyId: "family-apex", isFamilyRow: true, itemCount: 3 },
      { id: "anchor", familyId: "family-anchor", isFamilyRow: false, itemCount: 1 },
    ]);
  });

  it("keeps an item whose family has one item in the tile", () => {
    expect(foldFamilyMatches([{ id: "anchor", familyId: "family-anchor" }], APEX_ITEMS)).toEqual([
      { id: "anchor", familyId: "family-anchor", isFamilyRow: false, itemCount: 1 },
    ]);
  });
});

describe("countItemsByFamily", () => {
  it("counts the tile's items of each family", () => {
    const familyIdByItem = new Map([
      ["apx1", "family-apex"],
      ["apx2", "family-apex"],
      ["anchor", "family-anchor"],
    ]);

    expect(countItemsByFamily(familyIdByItem)).toEqual(
      new Map([
        ["family-apex", 2],
        ["family-anchor", 1],
      ]),
    );
  });
});
