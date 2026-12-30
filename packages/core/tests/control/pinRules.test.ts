import { it, expect } from "vitest";
import { validPin, lockoutMs } from "../../src/control";
it("preserves leading zeros and rejects anything except four to six digits", () => {
  for (const pin of ["0000", "01234", "123456"]) expect(validPin(pin)).toBe(true);
  for (const pin of ["123", "1234567", " 1234", "1234\n", "1e04"])
    expect(validPin(pin)).toBe(false);
});
it("backs off after five failures", () => {
  expect([0, 4, 5, 6, 9, 10, 100].map(lockoutMs)).toEqual([
    0, 0, 30000, 60000, 480000, 900000, 900000,
  ]);
});

it.each([-1, NaN, 1.5, Infinity])("rejects invalid failure count %s", (count) => {
  expect(() => lockoutMs(count)).toThrow(RangeError);
});
