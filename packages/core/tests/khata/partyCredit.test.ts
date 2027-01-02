import { CoreError, checkPartyCredit } from "../../src";

describe("partyCredit (T006)", () => {
  it("returns over_limit when limit ₹50,000, balance ₹45,000, new ₹8,000", () => {
    const result = checkPartyCredit({
      limitPaise: 5_000_000,
      balancePaise: 4_500_000,
      newCreditPaise: 800_000,
    });
    expect(result.status).toBe("over_limit");
    expect(result.usedBp).toBe(10600);
  });

  it("returns warn_near_limit (94%) when limit ₹50,000, balance ₹45,000, new ₹2,000", () => {
    const result = checkPartyCredit({
      limitPaise: 5_000_000,
      balancePaise: 4_500_000,
      newCreditPaise: 200_000,
    });
    expect(result.status).toBe("warn_near_limit");
    expect(result.usedBp).toBe(9400);
  });

  it("returns overdue with bill number when an open bill exceeds credit days", () => {
    const result = checkPartyCredit({
      limitPaise: 5_000_000,
      balancePaise: 1_000_000,
      newCreditPaise: 500_000,
      creditDays: 30,
      overdueBills: [{ billNo: "C1/26-27/000098", ageDays: 45, openPaise: 500_000 }],
    });
    expect(result.status).toBe("overdue");
    expect(result.reason).toBe("Overdue bill #C1/26-27/000098");
  });

  it("throws CREDIT_NOT_ALLOWED when limit is 0 or null", () => {
    for (const limitPaise of [null, 0] as const) {
      let caught: unknown;
      try {
        checkPartyCredit({ limitPaise, balancePaise: 0, newCreditPaise: 100_000 });
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(CoreError);
      expect((caught as CoreError).code).toBe("CREDIT_NOT_ALLOWED");
    }
  });
});
