import {
  formatBpInput,
  formatDiscountSummary,
  formatPaiseInput,
  parsePercentToBp,
  parseRupeesToPaise,
} from "./discountInputs";

describe("discountInputs", () => {
  it("formats and parses basis points and paise without floating point drift", () => {
    expect(formatBpInput(null)).toBe("");
    expect(formatBpInput(1000)).toBe("10");
    expect(formatBpInput(250)).toBe("2.5");
    expect(formatPaiseInput(null)).toBe("");
    expect(formatPaiseInput(5000)).toBe("50");
    expect(formatPaiseInput(5025)).toBe("50.25");

    expect(parsePercentToBp("  ")).toBeNull();
    expect(parsePercentToBp("10")).toBe(1000);
    expect(parsePercentToBp("2.5")).toBe(250);
    expect(() => parsePercentToBp("101")).toThrow();
    expect(() => parsePercentToBp("abc")).toThrow();

    expect(parseRupeesToPaise("")).toBeNull();
    expect(parseRupeesToPaise("50")).toBe(5000);
    expect(parseRupeesToPaise("75.50")).toBe(7550);
    expect(() => parseRupeesToPaise("-5")).toThrow();
    expect(() => parseRupeesToPaise("nope")).toThrow();

    expect(formatDiscountSummary(null, null, "Role default")).toBe("Role default");
    expect(formatDiscountSummary(500, 5000, "Role default")).toBe("5% / ₹50.00");
  });
});
