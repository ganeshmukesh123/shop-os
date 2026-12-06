import type { ISearchResult } from "@shopos/core";
import { rankedVariantIds } from "./rankedVariantIds";

const match = (kind: ISearchResult["kind"], id: string): ISearchResult => ({
  kind,
  id,
  tier: "prefix",
  billCount90d: 0,
});

describe("rankedVariantIds (spec 021 research D2)", () => {
  it("keeps the rank, and opens a family into its variants", () => {
    const variantIdsByFamily = new Map([["family-apex", ["apx1-1l", "apx2-1l"]]]);

    expect(
      rankedVariantIds(
        [match("variant", "anchor"), match("family", "family-apex")],
        variantIdsByFamily,
      ),
    ).toEqual(["anchor", "apx1-1l", "apx2-1l"]);
  });

  it("lists an id once, at its first place", () => {
    const variantIdsByFamily = new Map([["family-apex", ["apx1-1l", "apx2-1l"]]]);

    expect(
      rankedVariantIds(
        [match("variant", "apx2-1l"), match("family", "family-apex")],
        variantIdsByFamily,
      ),
    ).toEqual(["apx2-1l", "apx1-1l"]);
  });

  it("gives nothing for a family it has no variants for", () => {
    expect(rankedVariantIds([match("family", "family-gone")], new Map())).toEqual([]);
  });
});
