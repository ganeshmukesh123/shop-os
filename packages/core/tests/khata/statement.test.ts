import { buildStatement } from "../../src";

describe("statement (T007)", () => {
  it("computes opening balance from prior entries, orders period rows by date, and matches closing balance", () => {
    const result = buildStatement({
      fromDate: "2027-02-01",
      toDate: "2027-02-28",
      entries: [
        { id: "e4", businessDate: "2027-03-05", amountPaise: 100_000, entryType: "bill_credit" },
        { id: "e3", businessDate: "2027-02-15", amountPaise: -300_000, entryType: "payment" },
        {
          id: "e1",
          businessDate: "2027-01-10",
          amountPaise: 1_200_000,
          entryType: "opening_balance",
        },
        { id: "e2", businessDate: "2027-02-03", amountPaise: 500_000, entryType: "bill_credit" },
      ],
    });

    expect(result.openingPaise).toBe(1_200_000);
    expect(result.entries.map((row) => row.entry.id)).toEqual(["e2", "e3"]);
    expect(result.entries.map((row) => row.runningBalancePaise)).toEqual([1_700_000, 1_400_000]);
    expect(result.closingPaise).toBe(1_400_000);
  });
});
