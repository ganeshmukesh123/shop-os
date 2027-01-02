import { allocateTenders } from "../../src/tenders/allocateTenders";

describe("allocateTenders (003 T008)", () => {
  it("computes ₹150 change due on ₹2,000 cash for ₹1,850 bill and splits cash + pending UPI", () => {
    const cashOnly = allocateTenders({
      billTotalPaise: 185_000,
      tenders: [{ mode: "cash", amountPaise: 185_000, tenderedPaise: 200_000 }],
    });
    expect(cashOnly.totalChangeDuePaise).toBe(15_000);
    expect(cashOnly.hasPendingUpi).toBe(false);

    const split = allocateTenders({
      billTotalPaise: 200_000,
      tenders: [
        { mode: "cash", amountPaise: 100_000, tenderedPaise: 100_000 },
        { mode: "upi", amountPaise: 100_000 },
      ],
    });
    expect(split.hasPendingUpi).toBe(true);
    expect(split.tenders[1]!.status).toBe("pending_confirmation");
  });

  it("refuses tenders that do not match the total and credit tender without partyId", () => {
    expect(() =>
      allocateTenders({
        billTotalPaise: 200_000,
        tenders: [{ mode: "cash", amountPaise: 150_000 }],
      }),
    ).toThrowError(expect.objectContaining({ code: "TENDERS_DO_NOT_MATCH_TOTAL" }));

    expect(() =>
      allocateTenders({
        billTotalPaise: 200_000,
        tenders: [{ mode: "credit", amountPaise: 200_000 }],
      }),
    ).toThrowError(expect.objectContaining({ code: "CREDIT_NEEDS_PARTY" }));
  });
});
