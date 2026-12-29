import { CoreError } from "../../src/errors";
import {
  canonicalShadeCode,
  normaliseShadeCode,
  normaliseShadeName,
} from "../../src/tinting/shadeCode";

describe("canonicalShadeCode (spec 020)", () => {
  it("trims, collapses inner spaces, and upper-cases without throwing on empty input", () => {
    expect(canonicalShadeCode("  ab   12  ")).toBe("AB 12");
    expect(canonicalShadeCode("ab12")).toBe("AB12");
    expect(canonicalShadeCode("   ")).toBe("");
  });
});

/** Spec 020 T003 (research D3, FR-005): shade code and name normalisation at the counter. */
describe("normaliseShadeCode (spec 020 T003)", () => {
  it("trims, collapses inner spaces, and upper-cases a shade code", () => {
    expect(normaliseShadeCode("  ap   7241  ")).toBe("AP 7241");
    expect(normaliseShadeCode("4p0912")).toBe("4P0912");
  });

  it("accepts codes of length 1 and length 20", () => {
    expect(normaliseShadeCode("7")).toBe("7");
    expect(normaliseShadeCode("12345678901234567890")).toBe("12345678901234567890");
  });

  it.each(["", "   ", "\t\n"])("rejects blank shade code %j with INVALID_SHADE_CODE", (blank) => {
    expect(() => normaliseShadeCode(blank)).toThrow(CoreError);
    try {
      normaliseShadeCode(blank);
    } catch (error) {
      expect(error).toBeInstanceOf(CoreError);
      expect((error as CoreError).code).toBe("INVALID_SHADE_CODE");
    }
  });

  it("rejects a code longer than 20 characters after normalisation", () => {
    const twentyOneChars = "A".repeat(21);

    expect(() => normaliseShadeCode(twentyOneChars)).toThrow(CoreError);
    try {
      normaliseShadeCode(twentyOneChars);
    } catch (error) {
      expect((error as CoreError).code).toBe("INVALID_SHADE_CODE");
    }
  });
});

describe("normaliseShadeName (spec 020 T003)", () => {
  it("trims and collapses spaces on an explicit shade name", () => {
    expect(normaliseShadeName("  Magnolia   Mist  ", "7241")).toBe("Magnolia Mist");
  });

  it.each([undefined, null, "", "   "])(
    "defaults blank shade name %j to the normalised shade code",
    (blankName) => {
      expect(normaliseShadeName(blankName, "  ap-7241 ")).toBe("AP-7241");
    },
  );

  it("rejects a shade name longer than 60 characters", () => {
    const sixtyOneChars = "M".repeat(61);

    expect(() => normaliseShadeName(sixtyOneChars, "7241")).toThrow(CoreError);
    try {
      normaliseShadeName(sixtyOneChars, "7241");
    } catch (error) {
      expect((error as CoreError).code).toBe("INVALID_FIELD");
    }
  });
});
