import { CoreError } from "../../src/errors";
import { checkMachineAmount, validateMachineAmount } from "../../src/tinting/machineAmount";

/** Spec 020 T004 (research D6, FR-003): machine-quoted amount rules and below-plain warning. */
describe("validateMachineAmount (spec 020 T004)", () => {
  it("accepts positive integer paise amounts such as ₹1,450.00 and ₹0.01", () => {
    expect(validateMachineAmount(145_000)).toBe(145_000);
    expect(validateMachineAmount(1)).toBe(1);
  });

  it.each([
    0,
    -1,
    -50_000,
    12.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ])("rejects %s with INVALID_MACHINE_AMOUNT", (badAmount) => {
    expect(() => validateMachineAmount(badAmount)).toThrow(CoreError);
    try {
      validateMachineAmount(badAmount);
    } catch (error) {
      expect((error as CoreError).code).toBe("INVALID_MACHINE_AMOUNT");
    }
  });
});

describe("checkMachineAmount (spec 020 T004)", () => {
  it("warns without blocking when tinted can amount ₹1,100 is below plain can price ₹1,200", () => {
    expect(checkMachineAmount({ amountPaise: 110_000, plainCanPricePaise: 120_000 })).toEqual({
      amountPaise: 110_000,
      isBelowPlainPrice: true,
    });
  });

  it("does not warn when tinted can amount equals or exceeds plain can price", () => {
    expect(checkMachineAmount({ amountPaise: 120_000, plainCanPricePaise: 120_000 })).toEqual({
      amountPaise: 120_000,
      isBelowPlainPrice: false,
    });
    expect(checkMachineAmount({ amountPaise: 145_000, plainCanPricePaise: 120_000 })).toEqual({
      amountPaise: 145_000,
      isBelowPlainPrice: false,
    });
  });

  it("never warns for tint-only lines where plainCanPricePaise is null", () => {
    expect(checkMachineAmount({ amountPaise: 18_000, plainCanPricePaise: null })).toEqual({
      amountPaise: 18_000,
      isBelowPlainPrice: false,
    });
  });
});
