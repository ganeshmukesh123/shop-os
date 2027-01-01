import { it, expect } from "vitest";
import { effectiveDiscountLimit, discountLimit } from "../../src/control";
it("overrides each discount cap independently, including zero", () => {
  const role = { bp: 300, paise: 500 };
  expect(discountLimit(role, { bp: 0, paise: null })).toEqual({ bp: 0, paise: 500 });
  expect(discountLimit(role, { bp: null, paise: 0 })).toEqual({ bp: 300, paise: 0 });
});

it("applies the tighter cap after rounding", () => {
  const none = { bp: null, paise: null };
  expect(effectiveDiscountLimit(none, none, 10)).toBeNull();
  expect(effectiveDiscountLimit({ bp: 1000, paise: null }, none, 15)).toBe(2);
  expect(effectiveDiscountLimit({ bp: 1000, paise: null }, { ...none, paise: 5000 }, 100000)).toBe(
    5000,
  );
  for (const invalid of [
    { bp: 10001, paise: null },
    { bp: null, paise: NaN },
  ])
    expect(() => discountLimit(invalid, none)).toThrow();
  expect(() => effectiveDiscountLimit(none, none, -1)).toThrow();
});
