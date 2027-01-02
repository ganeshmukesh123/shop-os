import { spreadBillDiscount } from "../../src/pricing/spreadBillDiscount";

describe("spreadBillDiscount (003 T005)", () => {
  it("spreads ₹100 on ₹600 and ₹400 to ₹60 and ₹40", () => {
    expect(spreadBillDiscount([60_000, 40_000], 10_000)).toEqual([6_000, 4_000]);
  });

  it("spreads ₹100 across three equal ₹333.33 lines with remainder on last line summing exactly to ₹100.00", () => {
    const shares = spreadBillDiscount([33_333, 33_333, 33_333], 10_000);
    expect(shares).toEqual([3_333, 3_333, 3_334]);
    expect(shares.reduce((sum, val) => sum + val, 0)).toBe(10_000);
  });

  it("returns all zeros when bill discount is zero", () => {
    expect(spreadBillDiscount([60_000, 40_000], 0)).toEqual([0, 0]);
  });
});
