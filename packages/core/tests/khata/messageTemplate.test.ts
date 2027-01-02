import { CoreError, renderMessageTemplate } from "../../src";

describe("messageTemplate (T008)", () => {
  it("fills all allowed placeholders with Indian rupee grouping", () => {
    const rendered = renderMessageTemplate(
      "Namaste {name}, balance {amount} (oldest {oldest_bill}). Pay to {upi_id} — {shop_name}",
      {
        name: "Ramesh Hardware",
        amountPaise: 12_500_050,
        oldestBill: "C1/26-27/000098",
        upiId: "sharma@upi",
        shopName: "Sharma Paints",
      },
    );
    expect(rendered).toBe(
      "Namaste Ramesh Hardware, balance ₹1,25,000.50 (oldest C1/26-27/000098). Pay to sharma@upi — Sharma Paints",
    );
  });

  it("rejects unknown placeholders with UNKNOWN_PLACEHOLDER", () => {
    let caught: unknown;
    try {
      renderMessageTemplate("Hello {name}, click {evil_link}", {
        name: "Ramesh",
        amountPaise: 100_000,
        shopName: "Sharma Paints",
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CoreError);
    expect((caught as CoreError).code).toBe("UNKNOWN_PLACEHOLDER");
  });
});
