import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { CashSession, CASH_SESSION_TEST_IDS as TEST_IDS } from "./index";

describe("CashSession (T045)", () => {
  it("opens a drawer, counts by denomination with live variance, and closes", async () => {
    let status: "none" | "open" | "counting" = "none";
    const fake = installFakeShopos({
      "cash.current": () => {
        if (status === "none") {
          throw Object.assign(new Error("No open session"), { code: "NO_OPEN_SESSION" });
        }
        return {
          session: {
            id: "sess-1",
            counterCode: "C1",
            businessDate: "2027-01-02",
            sessionNo: 1,
            status,
            openingFloatPaise: 200_000,
            openedBy: "owner",
            openedAt: 1000,
            expectedPaise: null,
            countedPaise: null,
            variancePaise: null,
            varianceReason: null,
            closedBy: null,
            closedAt: null,
          },
          expectedPaise: 200_000,
          entries: [],
          denominationsPaise: [50_000, 10_000],
        };
      },
      "cash.open": () => {
        status = "open";
        return { session: {} as never };
      },
      "cash.startCount": () => {
        status = "counting";
        return { session: {} as never };
      },
      "cash.close": () => {
        status = "none";
        return { session: {} as never, variancePaise: -10_000, alerted: false };
      },
    });
    renderWithTheme(
      <ToastProvider>
        <CashSession />
      </ToastProvider>,
    );
    const floatInput = await screen.findByTestId(TEST_IDS.floatInput);
    await userEvent.clear(floatInput);
    await userEvent.type(floatInput, "2000");
    await userEvent.click(screen.getByTestId(TEST_IDS.openButton));

    expect((await screen.findByTestId(TEST_IDS.expectedText)).textContent).toContain("₹2,000.00");
    await userEvent.click(screen.getByTestId(TEST_IDS.startCountButton));

    const denomInputs = await screen.findAllByTestId(TEST_IDS.denomInput);
    await userEvent.type(denomInputs[0]!, "3"); // 3 x 500 = 1500
    await userEvent.type(denomInputs[1]!, "4"); // 4 x 100 = 400 -> 1900 (diff -100)
    expect(screen.getByTestId(TEST_IDS.countedTotalText).textContent).toContain("₹1,900.00");
    expect(screen.getByTestId(TEST_IDS.varianceText).textContent).toContain("-₹100.00");

    await userEvent.type(screen.getByTestId(TEST_IDS.varianceReasonInput), "Petty cash");
    await userEvent.click(screen.getByTestId(TEST_IDS.closeButton));

    expect(fake.calls).toContainEqual({
      commandName: "cash.close",
      input: {
        denominations: { "50000": 3, "10000": 4 },
        varianceReason: "Petty cash",
      },
    });
  });
});
