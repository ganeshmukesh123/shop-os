import { CoreError } from "../../src/errors";
import { CODE128_PATTERNS, encodeCode128B } from "../../src/barcode/code128";

/**
 * Spec 002 T072 (OD-3 in-house, research D13): Code 128 set B for item codes such as ITM-0042.
 * Checksums are worked by hand below. A cross-check against ISO/IEC 15417 examples is an open item
 * (research.md); the real check is scanning printed labels with a USB scanner (T082).
 */
const widthOf = (pattern: string) =>
  [...pattern].reduce((total, digit) => total + Number(digit), 0);

describe("the Code 128 pattern table (spec 002 T072)", () => {
  it("has 107 distinct symbols of 11 modules, and a 13-module stop", () => {
    expect(CODE128_PATTERNS).toHaveLength(107);
    expect(new Set(CODE128_PATTERNS).size).toBe(107);
    expect(CODE128_PATTERNS.slice(0, 106).every((pattern) => widthOf(pattern) === 11)).toBe(true);
    expect(widthOf(CODE128_PATTERNS[106]!)).toBe(13);
  });

  it("knows the start B and stop symbols and the first values", () => {
    expect([CODE128_PATTERNS[104], CODE128_PATTERNS[106]]).toEqual(["211214", "2331112"]);
    expect(CODE128_PATTERNS.slice(0, 3)).toEqual(["212222", "222122", "222221"]);
  });
});

describe("encodeCode128B (spec 002 T072)", () => {
  it("encodes ITM-0042 with checksum 72", () => {
    // I=41 T=52 M=45 -=13 0=16 0=16 4=20 2=18 (ASCII - 32). Weighted by position 1 to 8:
    // 41+104+135+52+80+96+140+144 = 792; plus start B 104 = 896; 896 mod 103 = 72
    const encoded = encodeCode128B("ITM-0042");

    expect(encoded.values).toEqual([104, 41, 52, 45, 13, 16, 16, 20, 18, 72, 106]);
    expect(encoded.checksum).toBe(72);
  });

  it("encodes A with checksum 34, and lays out start, data, checksum and stop", () => {
    // A=33; 33 x 1 + 104 = 137; 137 mod 103 = 34
    const encoded = encodeCode128B("A");

    expect(encoded.checksum).toBe(34);
    expect(encoded.pattern).toBe(
      CODE128_PATTERNS[104]! +
        CODE128_PATTERNS[33]! +
        CODE128_PATTERNS[34]! +
        CODE128_PATTERNS[106]!,
    );
    expect(encoded.moduleCount).toBe(11 * 3 + 13);
  });

  it("encodes a lower-case and space, ITM 0042b", () => {
    // I41 T52 M45 space0 0=16 0=16 4=20 2=18 b=66:
    // 41+104+135+0+80+96+140+144+594 = 1334; +104 = 1438; 1438 mod 103 = 99
    expect(encodeCode128B("ITM 0042b").checksum).toBe(99);
  });

  it("refuses an empty code and characters set B cannot carry", () => {
    expect(() => encodeCode128B("")).toThrow(CoreError);
    expect(() => encodeCode128B("ITM-००42")).toThrow(
      expect.objectContaining({ code: "INVALID_BARCODE" }) as CoreError,
    );
  });
});
