import { checkPartyCredit } from "../../src/khata/partyCredit";

describe("creditLimit (003 T008)", () => {
  it("flags ₹8,000 credit on balance ₹45,000 and limit ₹50,000 as over_limit", () => {
    const result = checkPartyCredit({
      balancePaise: 4_500_000,
      newCreditPaise: 800_000,
      limitPaise: 5_000_000,
      creditDays: 30,
      overdueBills: [],
    });
    expect(result.status).toBe("over_limit");
    expect(result.usedBp).toBe(10_600);
  });
});
