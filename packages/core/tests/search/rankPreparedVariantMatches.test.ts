import {
  prepareSearchEntry,
  rankPreparedVariantMatches,
  type ISearchEntry,
} from "../../src/search/rankSearchMatches";

/** Spec 021 research D2: the Items list needs the items that matched, not the bill's family rows. */
const apexPack = (variantId: string, base: string): ISearchEntry => ({
  variantId,
  familyId: "family-apex",
  familyVariantCount: 3,
  names: [`Apex Exterior Emulsion ${base} 4 L`],
  codes: [],
});

const ENTRIES = [
  apexPack("apx1", "APX1"),
  apexPack("apx2", "APX2"),
  apexPack("apx99", "APX99"),
  {
    variantId: "anchor",
    familyId: "family-anchor",
    familyVariantCount: 1,
    names: ["Anchor switch 6A"],
    codes: [],
  },
];

const PREPARED = ENTRIES.map(prepareSearchEntry);

describe("rankPreparedVariantMatches (spec 021)", () => {
  it("lists the items of a family that matched, never the family: APX2, then APX1 by typo", () => {
    const results = rankPreparedVariantMatches("apx2", PREPARED, new Map());

    expect(results.map((result) => [result.kind, result.id, result.tier])).toEqual([
      ["variant", "apx2", "whole_word"],
      ["variant", "apx1", "fuzzy"],
    ]);
  });

  it("ranks as the bill search does: whole word first, then busier items", () => {
    const sales = new Map([["apx99", 4]]);

    const results = rankPreparedVariantMatches("apex", PREPARED, sales);

    expect(results.map((result) => result.id)).toEqual(["apx99", "apx1", "apx2"]);
  });

  it("finds nothing for an empty search", () => {
    expect(rankPreparedVariantMatches("  ", PREPARED, new Map())).toEqual([]);
  });
});
