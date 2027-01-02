import { CoreError, assertLedgerEntrySign, sumLedger, type LedgerEntryType } from "../../src";

describe("ledgerSum (T003)", () => {
  it("sums opening ₹12,000 + bill ₹8,000 - payment ₹15,000 = ₹5,000", () => {
    const balance = sumLedger([
      { entryType: "opening_balance", amountPaise: 1_200_000 },
      { entryType: "bill_credit", amountPaise: 800_000 },
      { entryType: "payment", amountPaise: -1_500_000 },
    ]);
    expect(balance).toBe(500_000);
  });

  it("enforces sign rules per entry type", () => {
    expect(assertLedgerEntrySign("bill_credit", 10_000)).toBe(10_000);
    expect(assertLedgerEntrySign("payment", -10_000)).toBe(-10_000);
    expect(assertLedgerEntrySign("adjustment", 5_000)).toBe(5_000);
    expect(assertLedgerEntrySign("adjustment", -5_000)).toBe(-5_000);

    expect(() => assertLedgerEntrySign("bill_credit", -100)).toThrow(CoreError);
    expect(() => assertLedgerEntrySign("payment", 100)).toThrow(CoreError);
    expect(() => assertLedgerEntrySign("adjustment", 0)).toThrow(CoreError);
  });

  it("keeps balance equal to the exact sum across 1,000 random entries", () => {
    // Deterministic PRNG so the property test is reproducible.
    let seed = 20270102;
    const nextInt = (max: number) => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed % max;
    };

    const entries: Array<{ entryType: LedgerEntryType; amountPaise: number }> = [];
    let expected = 0;

    for (let index = 0; index < 1000; index += 1) {
      const magnitude = 100 + nextInt(500_000);
      const kindRoll = nextInt(4);
      let entryType: LedgerEntryType;
      let amountPaise: number;
      if (kindRoll === 0) {
        entryType = "bill_credit";
        amountPaise = magnitude;
      } else if (kindRoll === 1) {
        entryType = "payment";
        amountPaise = -magnitude;
      } else if (kindRoll === 2) {
        entryType = "payment_reverse";
        amountPaise = magnitude;
      } else {
        entryType = "adjustment";
        amountPaise = nextInt(2) === 0 ? magnitude : -magnitude;
      }
      entries.push({ entryType, amountPaise });
      expected += amountPaise;
    }

    expect(sumLedger(entries)).toBe(expected);
  });
});
