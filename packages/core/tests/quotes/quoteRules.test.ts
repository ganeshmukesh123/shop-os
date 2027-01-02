import {
  checkQuoteConversion,
  isQuoteExpired,
  quoteOpenQtyMilli,
  quoteValidUntil,
} from "../../src/quotes/quoteRules";

describe("quoteRules (003 T011)", () => {
  it("computes open qty, valid_until (+7 days), and requires pricing choice once expired", () => {
    expect(quoteOpenQtyMilli(10_000, 4_000)).toBe(6_000);
    const validUntil = quoteValidUntil("2026-05-01", 7);
    expect(validUntil).toBe("2026-05-08");
    expect(isQuoteExpired(validUntil, "2026-05-08")).toBe(false);
    expect(isQuoteExpired(validUntil, "2026-05-10")).toBe(true);

    // Day 5 (within validity): keeps quoted prices without needing explicit choice.
    const day5 = checkQuoteConversion({
      quotedQtyMilli: 10_000,
      convertedQtyMilli: 4_000,
      requestedQtyMilli: 6_000,
      validUntil,
      todayBusinessDate: "2026-05-06",
    });
    expect(day5).toEqual({ openQtyMilli: 6_000, isExpired: false, pricing: "keep" });

    // Day 9 (expired): missing choice throws PRICING_CHOICE_REQUIRED.
    expect(() =>
      checkQuoteConversion({
        quotedQtyMilli: 10_000,
        convertedQtyMilli: 0,
        requestedQtyMilli: 5_000,
        validUntil,
        todayBusinessDate: "2026-05-10",
      }),
    ).toThrowError(expect.objectContaining({ code: "PRICING_CHOICE_REQUIRED" }));

    // Explicit choice succeeds.
    expect(
      checkQuoteConversion({
        quotedQtyMilli: 10_000,
        convertedQtyMilli: 0,
        requestedQtyMilli: 5_000,
        validUntil,
        todayBusinessDate: "2026-05-10",
        pricingChoice: "refresh",
      }).pricing,
    ).toBe("refresh");

    // Overdrawn throws QUOTE_LINE_OVERDRAWN.
    expect(() =>
      checkQuoteConversion({
        quotedQtyMilli: 10_000,
        convertedQtyMilli: 6_000,
        requestedQtyMilli: 5_000,
        validUntil,
        todayBusinessDate: "2026-05-06",
      }),
    ).toThrowError(expect.objectContaining({ code: "QUOTE_LINE_OVERDRAWN" }));
  });
});
