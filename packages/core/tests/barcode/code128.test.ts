import { CoreError } from "../../src/errors";
import { CODE128_PATTERNS, encodeCode128B } from "../../src/barcode/code128";

/**
 * Spec 002 T072 (OD-3 in-house, research D13): Code 128 set B for item codes such as ITM-0042.
 * Verifies ISO/IEC 15417:2007 structural invariants (107 unique symbols, 1-to-4 module widths,
 * even bar-width parity, 11/13 modules) and full bar-space patterns for ITM-0042 plus three
 * hand-worked Set B fixtures (PJJ123C, Code 128, Wikipedia) derived from the ISO/IEC 15417:2007
 * Table 1 symbol patterns and modulo-103 check rule. Cross-checking against official standard
 * examples / an independent decoder (OI-7) and scanning printed labels with a USB scanner (T082)
 * remain open until verified outside this encoder.
 */
const widthOf = (pattern: string) =>
  [...pattern].reduce((total, digit) => total + Number(digit), 0);

const barWidthOf = (pattern: string) =>
  [...pattern]
    .filter((_digit, elementIndex) => elementIndex % 2 === 0)
    .reduce((total, digit) => total + Number(digit), 0);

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

  it("satisfies ISO/IEC 15417 even bar parity and 1-to-4 module widths for every symbol", () => {
    const validElements = CODE128_PATTERNS.every((pattern) => /^[1-4]{6,7}$/.test(pattern));
    const evenBarParity = CODE128_PATTERNS.every((pattern) => barWidthOf(pattern) % 2 === 0);

    expect(validElements).toBe(true);
    expect(evenBarParity).toBe(true);
  });
});

describe("encodeCode128B (spec 002 T072)", () => {
  it("encodes ITM-0042 with checksum 72 and exact bar-space pattern", () => {
    // I=41 T=52 M=45 -=13 0=16 0=16 4=20 2=18 (ASCII - 32). Weighted by position 1 to 8:
    // 41+104+135+52+80+96+140+144 = 792; plus start B 104 = 896; 896 mod 103 = 72
    // Start B 211214, I 231311, T 213311, M 113123, - 122132, 0 123122, 0 123122,
    // 4 221231, 2 223211, check(72) 122411, Stop 2331112
    const encoded = encodeCode128B("ITM-0042");

    expect(encoded.values).toEqual([104, 41, 52, 45, 13, 16, 16, 20, 18, 72, 106]);
    expect(encoded.checksum).toBe(72);
    expect(encoded.pattern).toBe(
      "2112142313112133111131231221321231221231222212312232111224112331112",
    );
    expect(encoded.moduleCount).toBe(11 * 10 + 13);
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

  it("matches hand-worked Set B vectors (PJJ123C, Code 128, Wikipedia)", () => {
    // Hand-worked forced Set B vectors from ISO/IEC 15417:2007 Table 1 patterns (not copied from
    // ISO normative example plates; OI-7 independent-encoder/scanner check remains open).
    // PJJ123C: 104 + 48*1 + 42*2 + 42*3 + 17*4 + 18*5 + 19*6 + 35*7 = 879; 879 mod 103 = 55
    const pjj = encodeCode128B("PJJ123C");
    expect(pjj.values).toEqual([104, 48, 42, 42, 17, 18, 19, 35, 55, 106]);
    expect(pjj.checksum).toBe(55);
    expect(pjj.pattern).toBe("2112143131211121331121331232212232112211321313213113212331112");
    expect(pjj.moduleCount).toBe(11 * 9 + 13);

    // Code 128: 104 + 35*1 + 79*2 + 68*3 + 69*4 + 0*5 + 17*6 + 18*7 + 24*8 = 1197; 1197 mod 103 = 64
    const code128 = encodeCode128B("Code 128");
    expect(code128.values).toEqual([104, 35, 79, 68, 69, 0, 17, 18, 24, 64, 106]);
    expect(code128.checksum).toBe(64);
    expect(code128.pattern).toBe(
      "2112141313211341111412211122142122221232212232113112221114222331112",
    );
    expect(code128.moduleCount).toBe(11 * 10 + 13);

    // Wikipedia: 104 + 55*1 + 73*2 + 75*3 + 73*4 + 80*5 + 69*6 + 68*7 + 73*8 + 65*9 = 3281; mod 103 = 88
    const wikipedia = encodeCode128B("Wikipedia");
    expect(wikipedia.values).toEqual([104, 55, 73, 75, 73, 80, 69, 68, 73, 65, 88, 106]);
    expect(wikipedia.checksum).toBe(88);
    expect(wikipedia.pattern).toBe(
      "2112143113211421122412111421121112421122141412211421121211244212112331112",
    );
    expect(wikipedia.moduleCount).toBe(11 * 11 + 13);
  });

  it("refuses an empty code and characters set B cannot carry", () => {
    expect(() => encodeCode128B("")).toThrow(CoreError);
    expect(() => encodeCode128B("ITM-००42")).toThrow(
      expect.objectContaining({ code: "INVALID_BARCODE" }) as CoreError,
    );
  });
});
