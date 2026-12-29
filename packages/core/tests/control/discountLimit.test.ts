import { it, expect } from "vitest";
import { discountLimit } from "../../src/control";
it("overrides each discount cap independently, including zero", () => {
  const role = { bp: 300, paise: 500 };
  expect(discountLimit(role, { bp: 0, paise: null })).toEqual({ bp: 0, paise: 500 });
  expect(discountLimit(role, { bp: null, paise: 0 })).toEqual({ bp: 300, paise: 0 });
});
