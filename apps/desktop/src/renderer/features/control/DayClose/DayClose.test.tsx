import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { DayClose, DAY_CLOSE_TEST_IDS as TEST_IDS } from "./index";

describe("DayClose (T045)", () => {
  it("renders summary figures, owner alerts, and document drill-down", async () => {
    installFakeShopos({
      "dayClose.summary": () => ({
        businessDate: "2027-01-02",
        counterCode: "C1",
        salesByMode: { cash: { amountPaise: 1_920_000, documentIds: ["bill-1"] } },
        pendingUpi: null,
        creditGiven: null,
        collections: null,
        returns: null,
        cancels: { amountPaise: 0, documentIds: [] },
        approvals: { count: 1, documentIds: ["appr-1"] },
        cash: {
          expectedPaise: 1_845_000,
          countedPaise: 1_820_000,
          variancePaise: -25_000,
          documentIds: ["entry-1"],
        },
        documentIds: ["bill-1", "appr-1", "entry-1"],
        openExceptions: [
          { id: "ex-1", kind: "cash_variance", detail: "Short ₹250", createdAt: 1000 },
        ],
      }),
    });
    renderWithTheme(<DayClose />);
    expect((await screen.findByTestId(TEST_IDS.exceptionsBanner)).textContent).toContain(
      "cash_variance",
    );
    expect(screen.getByTestId(TEST_IDS.cashSummaryText).textContent).toContain("₹18,200.00");
    await userEvent.click(screen.getByRole("button", { name: /1 Documents/i }));
    expect((await screen.findByTestId(TEST_IDS.drilldownList)).textContent).toContain("bill-1");
  });
});
