import { it, expect } from "vitest";
import { expectedCash, cashVariance } from "../../src/control/expectedCash";
it("reconciles the example counter with a ₹250 shortfall", () => {
  const entries = [200000, 1920000, 150000, -25000, -100000, -300000].map((amountPaise) => ({
    amountPaise,
  }));
  const expected = expectedCash(entries);
  expect(expected).toBe(1845000);
  expect(cashVariance(expected, 1820000)).toBe(-25000);
});
it.each([1.1, NaN, Infinity, Number.MAX_SAFE_INTEGER])(
  "rejects invalid cash sums including %s",
  (amountPaise) => {
    expect(() => expectedCash([{ amountPaise }, { amountPaise: 1 }])).toThrowError(
      expect.objectContaining({ code: "INVALID_AMOUNT" }),
    );
  },
);

it("rejects negative counted cash", () => {
  expect(() => cashVariance(10, -1)).toThrowError(
    expect.objectContaining({ code: "INVALID_AMOUNT" }),
  );
});
it("accepts zero counted cash as a full shortfall", () => {
  expect(cashVariance(10, 0)).toBe(-10);
});
