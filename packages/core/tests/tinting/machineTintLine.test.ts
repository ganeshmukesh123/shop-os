import { CoreError } from "../../src/errors";
import {
  TINTING_ITEM_CODE,
  TINTING_SYSTEM_KEY,
  assertBrandedLibraryShade,
  assertExclusiveTintChoice,
  assertMachineTintForVariant,
  computeMachineTintLineTotal,
  isStocklessVariant,
} from "../../src/tinting/machineTintLine";

/** Spec 020 T005 (research D4, D7, FR-004): machine-tint line math and stockless variants. */
describe("isStocklessVariant (spec 020 T005)", () => {
  it("treats any variant with a systemKey as stockless, and normal variants as stocked", () => {
    expect(isStocklessVariant({ systemKey: TINTING_SYSTEM_KEY })).toBe(true);
    expect(isStocklessVariant({ systemKey: "delivery" })).toBe(true);
    expect(isStocklessVariant({ systemKey: null })).toBe(false);
    expect(isStocklessVariant({ systemKey: undefined })).toBe(false);
    expect(isStocklessVariant({})).toBe(false);
    expect(TINTING_ITEM_CODE).toBe("SYS-TINTING");
  });
});

describe("assertExclusiveTintChoice (spec 020 T005)", () => {
  it("allows plain, formula-tint-only, or machine-tint-only lines", () => {
    expect(() => assertExclusiveTintChoice({})).not.toThrow();
    expect(() => assertExclusiveTintChoice({ tint: { formulaId: "f-1" } })).not.toThrow();
    expect(() => assertExclusiveTintChoice({ machineTint: { shadeId: "s-1" } })).not.toThrow();
  });

  it("rejects a line carrying both formula tint and machine tint", () => {
    expect(() =>
      assertExclusiveTintChoice({ tint: { formulaId: "f-1" }, machineTint: { shadeId: "s-1" } }),
    ).toThrow(CoreError);
  });
});

describe("assertMachineTintForVariant (spec 020 T005)", () => {
  it("requires machineTint for a system-key variant and throws MACHINE_TINT_REQUIRED without it", () => {
    expect(() =>
      assertMachineTintForVariant({
        systemKey: TINTING_SYSTEM_KEY,
        machineTint: { shadeId: "s-1" },
      }),
    ).not.toThrow();

    expect(() => assertMachineTintForVariant({ systemKey: TINTING_SYSTEM_KEY })).toThrow(CoreError);
    try {
      assertMachineTintForVariant({ systemKey: TINTING_SYSTEM_KEY });
    } catch (error) {
      expect((error as CoreError).code).toBe("MACHINE_TINT_REQUIRED");
    }
  });

  it("allows normal stocked variants without machineTint", () => {
    expect(() =>
      assertMachineTintForVariant({ systemKey: null, familyKind: "general" }),
    ).not.toThrow();
    expect(() =>
      assertMachineTintForVariant({ systemKey: null, familyKind: "base_paint" }),
    ).not.toThrow();
  });

  it("allows machineTint on base_paint cans and the Tinting system variant, and rejects other items with NOT_A_BASE", () => {
    expect(() =>
      assertMachineTintForVariant({
        systemKey: null,
        familyKind: "base_paint",
        machineTint: { shadeId: "s-1" },
      }),
    ).not.toThrow();

    for (const invalidTarget of [
      { systemKey: null, familyKind: "general" as const },
      { systemKey: null, familyKind: "paint" as const },
      { systemKey: null, familyKind: "colorant" as const },
      { systemKey: null, familyKind: "thinner_solvent" as const },
      { systemKey: "delivery", familyKind: "general" as const },
    ]) {
      expect(() =>
        assertMachineTintForVariant({ ...invalidTarget, machineTint: { shadeId: "s-1" } }),
      ).toThrow(CoreError);
      try {
        assertMachineTintForVariant({ ...invalidTarget, machineTint: { shadeId: "s-1" } });
      } catch (error) {
        expect((error as CoreError).code).toBe("NOT_A_BASE");
      }
    }
  });
});

describe("assertBrandedLibraryShade (spec 020 FR-008)", () => {
  it("returns the brand name for a branded library shade", () => {
    expect(
      assertBrandedLibraryShade({
        source: "library",
        brandId: "brand-1",
        brandName: "Asian Paints",
      }),
    ).toBe("Asian Paints");
  });

  it("rejects custom and brandless shades with INVALID_FIELD", () => {
    for (const invalidShade of [
      { source: "custom", brandId: null, brandName: null },
      { source: "custom", brandId: "brand-1", brandName: "Asian Paints" },
      { source: "library", brandId: null, brandName: null },
      { source: "library", brandId: "brand-1", brandName: null },
      { source: "library", brandId: "brand-1", brandName: "   " },
    ]) {
      expect(() => assertBrandedLibraryShade(invalidShade)).toThrow(CoreError);
      try {
        assertBrandedLibraryShade(invalidShade);
      } catch (error) {
        expect((error as CoreError).code).toBe("INVALID_FIELD");
      }
    }
  });
});

describe("computeMachineTintLineTotal (spec 020 T005)", () => {
  it("multiplies quantity by machine amount per can: 2 cans x ₹1,450.00 = ₹2,900.00", () => {
    expect(computeMachineTintLineTotal({ quantityMilli: 2_000, amountPerCanPaise: 145_000 })).toBe(
      290_000,
    );
  });

  it("rejects zero or negative quantity with INVALID_QUANTITY", () => {
    expect(() =>
      computeMachineTintLineTotal({ quantityMilli: 0, amountPerCanPaise: 145_000 }),
    ).toThrow(CoreError);
    try {
      computeMachineTintLineTotal({ quantityMilli: -1_000, amountPerCanPaise: 145_000 });
    } catch (error) {
      expect((error as CoreError).code).toBe("INVALID_QUANTITY");
    }
  });

  it("rejects zero or negative machine amount with INVALID_MACHINE_AMOUNT", () => {
    expect(() =>
      computeMachineTintLineTotal({ quantityMilli: 1_000, amountPerCanPaise: 0 }),
    ).toThrow(CoreError);
    try {
      computeMachineTintLineTotal({ quantityMilli: 1_000, amountPerCanPaise: 0 });
    } catch (error) {
      expect((error as CoreError).code).toBe("INVALID_MACHINE_AMOUNT");
    }
  });
});
