import { it, expect } from "vitest";
import { buildDayCloseSummary } from "../../src/control/dayCloseSummary";
const document = (id: string, amountPaise: number) => ({ id, amountPaise });
it("links daily figures to source records and separates pending UPI", () => {
  const summary = buildDayCloseSummary({
    salesByMode: { cash: [document("b1", 500), document("b2", 100)], upi: [document("b2", 400)] },
    pendingUpi: [document("b3", 600)],
    creditGiven: [document("b4", 300)],
    collections: [document("p1", 200)],
    returns: [document("r1", 100)],
    cancels: [document("b5", 150)],
    approvals: ["a1"],
    cash: {
      entries: [document("float", 1000), document("sale", 600)],
      countedPaise: 1500,
      countId: "count",
    },
  });
  expect(summary).toEqual({
    salesByMode: {
      cash: { amountPaise: 600, documentIds: ["b1", "b2"] },
      upi: { amountPaise: 400, documentIds: ["b2"] },
    },
    pendingUpi: { amountPaise: 600, documentIds: ["b3"] },
    creditGiven: { amountPaise: 300, documentIds: ["b4"] },
    collections: { amountPaise: 200, documentIds: ["p1"] },
    returns: { amountPaise: 100, documentIds: ["r1"] },
    cancels: { amountPaise: 150, documentIds: ["b5"] },
    approvals: { count: 1, documentIds: ["a1"] },
    cash: {
      expectedPaise: 1600,
      countedPaise: 1500,
      variancePaise: -100,
      documentIds: ["float", "sale", "count"],
    },
  });
});
it("distinguishes unavailable modules from no transactions", () => {
  const summary = buildDayCloseSummary({ salesByMode: { cash: [] }, cancels: [], approvals: [] });
  expect(summary.collections).toBeNull();
  expect(summary.cancels).toEqual({ amountPaise: 0, documentIds: [] });
});
