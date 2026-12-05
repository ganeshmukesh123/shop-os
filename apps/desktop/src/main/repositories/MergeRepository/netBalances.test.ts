import { netBalances } from "./netBalances";

describe("netBalances (spec 002 research D6 step 3)", () => {
  it("nets a transfer at both ends: 4 in on the floor, 1 out to the godown", () => {
    const balances = netBalances(
      [
        { locationId: "floor", batchId: null, qtyMilli: 4_000 },
        { locationId: "godown", batchId: null, qtyMilli: 1_000 },
      ],
      [{ locationId: "floor", batchId: null, qtyMilli: 1_000 }],
    );

    expect(balances).toEqual([
      { locationId: "floor", batchId: null, qtyMilli: 3_000 },
      { locationId: "godown", batchId: null, qtyMilli: 1_000 },
    ]);
  });

  it("keeps batches apart, keeps negative stock and drops a balance that is zero", () => {
    const balances = netBalances(
      [
        { locationId: "floor", batchId: "batch-1", qtyMilli: 2_000 },
        { locationId: "floor", batchId: "batch-2", qtyMilli: 1_000 },
      ],
      [
        { locationId: "floor", batchId: "batch-1", qtyMilli: 2_000 },
        { locationId: "floor", batchId: null, qtyMilli: 2_000 },
      ],
    );

    expect(balances).toEqual([
      { locationId: "floor", batchId: "batch-2", qtyMilli: 1_000 },
      { locationId: "floor", batchId: null, qtyMilli: -2_000 },
    ]);
  });
});
