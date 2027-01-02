import { refundForReturnLine } from "../../src/returns/refundForReturnLine";

describe("refundForReturnLine (003 T010)", () => {
  it("refunds 2 of 5 at ₹110 with ₹10 share each as ₹200 and does not double-subtract line discount", () => {
    // 5 pcs at ₹110 (₹550) with ₹50 total bill-discount share (₹10/pc) -> returning 2 refunds ₹200
    expect(
      refundForReturnLine({
        lineAmountPaise: 55_000,
        billDiscountSharePaise: 5_000,
        soldQtyMilli: 5_000,
        returnQtyMilli: 2_000,
      }),
    ).toBe(20_000);

    // 5 pcs at ₹110 with ₹50 line discount (amount_paise = ₹500) and ₹50 bill-discount share -> net ₹450 -> 2 pcs = ₹180
    expect(
      refundForReturnLine({
        lineAmountPaise: 50_000,
        billDiscountSharePaise: 5_000,
        soldQtyMilli: 5_000,
        returnQtyMilli: 2_000,
      }),
    ).toBe(18_000);
  });

  it("allocates multiple partial returns cumulatively so a 2-unit 1-paise net refunds 1 then 0", () => {
    const first = refundForReturnLine({
      lineAmountPaise: 1,
      billDiscountSharePaise: 0,
      soldQtyMilli: 2_000,
      returnQtyMilli: 1_000,
      alreadyReturnedQtyMilli: 0,
      alreadyRefundedPaise: 0,
    });
    expect(first).toBe(1);

    const second = refundForReturnLine({
      lineAmountPaise: 1,
      billDiscountSharePaise: 0,
      soldQtyMilli: 2_000,
      returnQtyMilli: 1_000,
      alreadyReturnedQtyMilli: 1_000,
      alreadyRefundedPaise: first,
    });
    expect(second).toBe(0);
    expect(first + second).toBe(1);
  });

  it("refuses returning more than sold minus already returned", () => {
    expect(() =>
      refundForReturnLine({
        lineAmountPaise: 50_000,
        billDiscountSharePaise: 0,
        soldQtyMilli: 5_000,
        returnQtyMilli: 4_000,
        alreadyReturnedQtyMilli: 2_000,
      }),
    ).toThrowError(expect.objectContaining({ code: "RETURN_EXCEEDS_SOLD" }));
  });
});
