import { buildHandlersFixture, saveOneBill } from "../helpers/handlersFixture";

/**
 * Spec 002 T048, PRD NFR-005 (no lost bills) and FR-BIL-015 (a side failure never blocks saving):
 * once a bill is committed, a failure to refresh the search ranking must not turn the reply into an
 * error. The bill is reported as saved or cancelled, and search rebuilds on its next query.
 */
function fixtureWithFailingRefresh() {
  const fixture = buildHandlersFixture();
  const refresh = vi.spyOn(fixture.services.search, "refreshSalesCounts").mockImplementation(() => {
    throw new Error("search index is busy");
  });
  const markForRebuild = vi.spyOn(fixture.services.search, "markForRebuild");
  return { fixture, refresh, markForRebuild };
}

const billCount = (fixture: ReturnType<typeof buildHandlersFixture>, status: string) =>
  (
    fixture.testDb.sqlite
      .prepare("select count(*) as rowCount from bill where status = ?")
      .get(status) as {
      rowCount: number;
    }
  ).rowCount;

describe("bills after a search refresh failure (spec 002 T048, NFR-005)", () => {
  it("reports a committed bill as saved and has search rebuild later", async () => {
    const { fixture, refresh, markForRebuild } = fixtureWithFailingRefresh();

    const billId = await saveOneBill(fixture);

    expect(billId).toBeTruthy();
    expect(billCount(fixture, "posted")).toBe(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(markForRebuild).toHaveBeenCalledTimes(1);
  });

  it("reports a committed cancel as cancelled, so a retry is not needed", async () => {
    const { fixture, markForRebuild } = fixtureWithFailingRefresh();
    const billId = await saveOneBill(fixture);

    const cancelled = await fixture.handlers["bills.cancel"]({ id: billId, reason: "Wrong item" });

    expect(cancelled.ok).toBe(true);
    expect(billCount(fixture, "cancelled")).toBe(1);
    expect(markForRebuild).toHaveBeenCalledTimes(2);
  });
});
