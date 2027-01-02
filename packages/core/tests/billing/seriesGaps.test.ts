import { findSeriesGaps } from "../../src/billing/seriesGaps";

describe("findSeriesGaps (003 T012)", () => {
  it("returns missing seq 3 for existing [1, 2, 4] and last_seq 4", () => {
    expect(findSeriesGaps([1, 2, 4], 4)).toEqual([3]);
    expect(findSeriesGaps([1, 2, 3], 3)).toEqual([]);
    expect(findSeriesGaps([2, 5], 5)).toEqual([1, 3, 4]);
  });
});
