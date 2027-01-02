import { allocateOldestFirst, openAmounts, reverseAllocations } from "../../src";

describe("allocateOldestFirst (T004)", () => {
  const sampleDebits = [
    { id: "b1", businessDate: "2027-01-01", amountPaise: 300_000, openPaise: 300_000 },
    { id: "b2", businessDate: "2027-01-20", amountPaise: 500_000, openPaise: 500_000 },
    { id: "b3", businessDate: "2027-02-10", amountPaise: 200_000, openPaise: 200_000 },
  ];

  it("allocates ₹6,000 oldest first across ₹3,000, ₹5,000, ₹2,000 bills", () => {
    const result = allocateOldestFirst(sampleDebits, 600_000);
    expect(result).toEqual({
      allocations: [
        { settledEntryId: "b1", amountPaise: 300_000 },
        { settledEntryId: "b2", amountPaise: 300_000 },
      ],
      unallocatedPaise: 0,
    });
  });

  it("allocates selected bills first, then oldest remaining", () => {
    const result = allocateOldestFirst(sampleDebits, 400_000, ["b3"]);
    expect(result).toEqual({
      allocations: [
        { settledEntryId: "b3", amountPaise: 200_000 },
        { settledEntryId: "b1", amountPaise: 200_000 },
      ],
      unallocatedPaise: 0,
    });
  });

  it("keeps excess above all open bills as unallocated advance and never exceeds open amount", () => {
    const result = allocateOldestFirst(sampleDebits, 1_250_000);
    expect(result.allocations).toEqual([
      { settledEntryId: "b1", amountPaise: 300_000 },
      { settledEntryId: "b2", amountPaise: 500_000 },
      { settledEntryId: "b3", amountPaise: 200_000 },
    ]);
    expect(result.unallocatedPaise).toBe(250_000);
  });

  it("undoes a reversed payment with negative allocations and restores open amounts", () => {
    const initial = [
      { settlingEntryId: "p1", settledEntryId: "b1", amountPaise: 300_000 },
      { settlingEntryId: "p1", settledEntryId: "b2", amountPaise: 300_000 },
    ];
    const reversals = reverseAllocations(initial);
    expect(reversals).toEqual([
      { settlingEntryId: "p1", settledEntryId: "b1", amountPaise: -300_000 },
      { settlingEntryId: "p1", settledEntryId: "b2", amountPaise: -300_000 },
    ]);

    // Reversing a second time produces nothing because net active allocations are now zero.
    expect(reverseAllocations([...initial, ...reversals])).toEqual([]);

    const reopened = openAmounts(sampleDebits, [...initial, ...reversals]);
    expect(reopened.map((debt) => debt.openPaise)).toEqual([300_000, 500_000, 200_000]);
  });

  it("allocates a ₹5,000 payment_out against negative purchase-bill entries using absolute amounts", () => {
    const payables = [
      { id: "pb1", businessDate: "2027-01-05", amountPaise: -400_000 },
      { id: "pb2", businessDate: "2027-01-18", amountPaise: -300_000 },
    ];
    const openPayables = openAmounts(payables, []);
    expect(openPayables.map((item) => item.openPaise)).toEqual([-400_000, -300_000]);

    const result = allocateOldestFirst(openPayables, 500_000);
    expect(result).toEqual({
      allocations: [
        { settledEntryId: "pb1", amountPaise: 400_000 },
        { settledEntryId: "pb2", amountPaise: 100_000 },
      ],
      unallocatedPaise: 0,
    });

    const afterPay = openAmounts(
      payables,
      result.allocations.map((line) => ({ settlingEntryId: "po1", ...line })),
    );
    expect(afterPay.map((item) => item.openPaise)).toEqual([0, -200_000]);
  });
});
