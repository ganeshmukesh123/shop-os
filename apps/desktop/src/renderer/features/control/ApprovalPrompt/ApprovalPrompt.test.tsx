import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ApprovalPrompt, APPROVAL_PROMPT_TEST_IDS as TEST_IDS } from "./index";

const REQUIREMENT = {
  kind: "below_cost" as const,
  subjectType: "bill_line",
  subjectId: "line-1",
  amountPaise: 8000,
  detail: { item: "Primer 1L" },
};

function setupPrompt(
  overrides: {
    onApproved?: (id: string) => void;
    onRejected?: (reason: string) => void;
    onCancel?: () => void;
    expiresInMs?: number;
  } = {},
) {
  const now = Date.now();
  const fake = installFakeShopos({
    "session.current": () => ({
      needsSetup: false,
      isLocked: false,
      user: { id: "counter-1", name: "Suresh Counter", role: "counter" },
      accounts: [
        { id: "owner-1", name: "Shop Owner" },
        { id: "counter-1", name: "Suresh Counter" },
      ],
    }),
    "approvals.request": () => ({
      approval: {
        id: "appr-1",
        kind: "below_cost",
        subjectType: "bill_line",
        subjectId: "line-1",
        subjectFingerprint: "",
        amountPaise: 8000,
        detail: { item: "Primer 1L" },
        requestedBy: "counter-1",
        deviceId: "dev-1",
        requestedAt: now,
        expiresAt: now + (overrides.expiresInMs ?? 120_000),
        status: "requested",
        decidedBy: null,
        decidedAt: null,
        decisionMode: null,
        reason: null,
        consumedByType: null,
        consumedById: null,
        consumedAt: null,
      },
    }),
    "approvals.decideAtCounter": (input) => {
      if (input.decision === "reject" && !input.reason?.trim()) {
        throw Object.assign(new Error("Enter a reason for rejecting this request."), {
          code: "REASON_REQUIRED",
        });
      }
      return {
        approval: {
          id: input.approvalId,
          kind: "below_cost",
          subjectType: "bill_line",
          subjectId: "line-1",
          subjectFingerprint: "",
          amountPaise: 8000,
          detail: { item: "Primer 1L" },
          requestedBy: "counter-1",
          deviceId: "dev-1",
          requestedAt: now,
          expiresAt: now + 120_000,
          status: input.decision === "approve" ? "approved" : "rejected",
          decidedBy: input.approverUserId,
          decidedAt: now,
          decisionMode: "pin",
          reason: input.reason ?? null,
          consumedByType: null,
          consumedById: null,
          consumedAt: null,
        },
      };
    },
  });
  renderWithTheme(
    <ApprovalPrompt
      requirement={REQUIREMENT}
      onApproved={overrides.onApproved ?? (() => {})}
      onRejected={overrides.onRejected ?? (() => {})}
      onCancel={overrides.onCancel ?? (() => {})}
    />,
  );
  return fake;
}

describe("ApprovalPrompt (T034)", () => {
  it("shows summary, requester, amount, countdown, and approves by owner PIN", async () => {
    const onApproved = vi.fn();
    const fake = setupPrompt({ onApproved });
    expect((await screen.findByTestId(TEST_IDS.summaryText)).textContent).toContain("Primer 1L");
    expect(screen.getByTestId(TEST_IDS.requesterText).textContent).toContain("Suresh Counter");
    expect(screen.getByTestId(TEST_IDS.amountText).textContent).toContain("₹80.00");
    expect(screen.getByTestId(TEST_IDS.countdownText).textContent).toMatch(/Expires in 2:00|1:59/);

    await userEvent.type(screen.getByTestId(TEST_IDS.pinInput), "1234");
    await userEvent.click(screen.getByTestId(TEST_IDS.approveButton));

    expect(fake.calls).toContainEqual({
      commandName: "approvals.decideAtCounter",
      input: {
        approvalId: "appr-1",
        approverUserId: "owner-1",
        pin: "1234",
        decision: "approve",
      },
    });
    expect(onApproved).toHaveBeenCalledWith("appr-1");
  });

  it("requires a reason on reject and passes the reason back", async () => {
    const onRejected = vi.fn();
    setupPrompt({ onRejected });
    await screen.findByTestId(TEST_IDS.summaryText);
    await userEvent.type(screen.getByTestId(TEST_IDS.pinInput), "1234");
    await userEvent.click(screen.getByTestId(TEST_IDS.rejectButton));
    expect((await screen.findByTestId(TEST_IDS.errorMessage)).textContent).toContain("reason");

    await userEvent.type(screen.getByTestId(TEST_IDS.pinInput), "1234");
    await userEvent.type(screen.getByTestId(TEST_IDS.reasonInput), "Price too low");
    await userEvent.click(screen.getByTestId(TEST_IDS.rejectButton));
    expect(onRejected).toHaveBeenCalledWith("Price too low");
  });
});
