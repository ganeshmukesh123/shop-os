import { gstinCheckCharacter, inspectGstin, isValidGstinFormat } from "../../src";

describe("gstin (T008)", () => {
  it("validates 15-character GSTIN shape and computes base-36 check character", () => {
    const prefix = "27AAPFU0939F1Z";
    const checkChar = gstinCheckCharacter(prefix);
    const fullGstin = `${prefix}${checkChar}`;

    expect(checkChar).toHaveLength(1);
    expect(isValidGstinFormat(fullGstin)).toBe(true);
    expect(inspectGstin(fullGstin.toLowerCase())).toEqual({
      normalized: fullGstin,
      formatValid: true,
      checksumValid: true,
      stateCode: "27",
    });

    // Altering the check character keeps format valid but fails checksum (warning-only).
    const wrongCheck = checkChar === "0" ? "1" : "0";
    const badCheckGstin = `${prefix}${wrongCheck}`;
    expect(isValidGstinFormat(badCheckGstin)).toBe(false);
    expect(inspectGstin(badCheckGstin)).toEqual({
      normalized: badCheckGstin,
      formatValid: true,
      checksumValid: false,
      stateCode: "27",
    });

    // Invalid state code or missing Z fails format.
    expect(isValidGstinFormat("95AAPFU0939F1Z5")).toBe(false);
    expect(isValidGstinFormat("27AAPFU0939F1X5")).toBe(false);
  });
});
