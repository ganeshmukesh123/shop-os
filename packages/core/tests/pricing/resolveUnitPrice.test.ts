import { resolveUnitPrice } from "../../src/pricing/resolveUnitPrice";

describe("resolveUnitPrice (003 T004)", () => {
  it("resolves party price over Contractor tier over Retail, and keeps manual price on tier change", () => {
    // Party ₹105 beats Contractor ₹110 beats Retail ₹120
    expect(
      resolveUnitPrice({
        retailPricePaise: 12_000,
        tierPricePaise: 11_000,
        partyPricePaise: 10_500,
      }),
    ).toEqual({ unitPricePaise: 10_500, priceSource: "party" });

    // No party price -> Contractor tier ₹110 beats Retail ₹120
    expect(
      resolveUnitPrice({
        retailPricePaise: 12_000,
        tierPricePaise: 11_000,
        partyPricePaise: null,
      }),
    ).toEqual({ unitPricePaise: 11_000, priceSource: "tier" });

    // No tier or party price -> Retail ₹120
    expect(
      resolveUnitPrice({
        retailPricePaise: 12_000,
        tierPricePaise: null,
        partyPricePaise: null,
      }),
    ).toEqual({ unitPricePaise: 12_000, priceSource: "retail" });

    // Manual price is kept even when tier/party changes
    expect(
      resolveUnitPrice({
        retailPricePaise: 12_000,
        tierPricePaise: 11_000,
        partyPricePaise: 10_500,
        manualPricePaise: 11_500,
        isManualPrice: true,
      }),
    ).toEqual({ unitPricePaise: 11_500, priceSource: "manual" });
  });
});
