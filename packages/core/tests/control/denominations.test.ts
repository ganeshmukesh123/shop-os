import { it, expect } from "vitest";
import { countTotal } from "../../src/control/denominations";
it("counts notes in paise", () =>
  expect(countTotal({ 50000: 30, 10000: 20, 1000: 7 })).toBe(1707000));
it("rejects a one paisa discrepancy", () => {
  expect(() => countTotal({ 50000: 1 }, 49999)).toThrowError(
    expect.objectContaining({ code: "COUNT_MISMATCH" }),
  );
});
it.each([
  [0, 1],
  [-1, 1],
  [100, -1],
  [100, 0.5],
  [50000, Number.MAX_SAFE_INTEGER],
])("rejects denomination %s with count %s", (value, count) => {
  expect(() => countTotal({ [value]: count })).toThrowError(
    expect.objectContaining({ code: "INVALID_AMOUNT" }),
  );
});

it("accepts a matching declaration", () => {
  expect(countTotal({ 100: 2 }, 200)).toBe(200);
});
