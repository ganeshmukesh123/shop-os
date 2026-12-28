import userEvent from "@testing-library/user-event";
import type { IMergeListRow, ItemsMergeReverseInput } from "@shopos/core";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import {
  MORNING_IN_KOLKATA_MS,
  NEW_YORK_SETTINGS,
} from "../../../../../tests/helpers/shopTimeZone";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { MergeLogDialog } from "./MergeLogDialog";
import { reversalDaysLeft } from "./reversalDaysLeft";
import { MERGE_LOG_ROW_TEST_IDS } from "./components/MergeLogRow/constants";
import { REVERSE_CELL_TEST_IDS } from "./components/ReverseCell/constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T051, log half: past merges, with Reverse and the days left until the window closes. */
const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.now();

function mergeRow(
  id: string,
  mergedName: string,
  overrides: Partial<IMergeListRow>,
): IMergeListRow {
  return {
    id,
    action: "merge",
    survivorId: "pipe-a",
    mergedId: `${id}-merged`,
    mergeLogId: null,
    moved: [],
    mergedWasActive: true,
    movedBatchIds: [],
    movedBarcodeIds: [],
    movedSearchNameIds: [],
    reason: "Entered twice",
    userLabel: "Owner",
    reversibleUntil: NOW + 20 * DAY_MS,
    createdAt: NOW - 10 * DAY_MS,
    survivorName: "PVC Pipe 1 inch",
    mergedName,
    isReversed: false,
    ...overrides,
  };
}

const ROWS = [
  mergeRow("open", "Pipe PVC one inch", {}),
  mergeRow("soon", "Pipe 2in", { reversibleUntil: NOW + DAY_MS / 2 }),
  mergeRow("undone", "Pipe 1in", { isReversed: true }),
  mergeRow("closed", "PVC pipe 1", { reversibleUntil: NOW - DAY_MS, createdAt: NOW - 31 * DAY_MS }),
];

async function openLog() {
  const fake = installFakeShopos({
    "items.merge.list": () => ({ merges: ROWS, total: 3 }),
    "items.merge.reverse": () => ({ reverseLog: {} as never }),
  });
  const onReversed = vi.fn();
  renderWithTheme(<MergeLogDialog onClose={vi.fn()} onReversed={onReversed} />);
  return { fake, onReversed };
}

const rowOf = async (name: string) =>
  (
    await screen.findByTestIdWithRole(MERGE_LOG_ROW_TEST_IDS.nameRowHeader, {
      role: "rowheader",
      name: new RegExp(name),
    })
  ).closest("tr")!;

describe("MergeLogDialog (spec 002 T051)", () => {
  it("says for each merge whether it can still be reversed, and for how many days", async () => {
    await openLog();

    expect(
      within(await rowOf("Pipe PVC one inch")).getByTestIdWithText(
        REVERSE_CELL_TEST_IDS.daysLeftText,
        "20 days left",
      ),
    ).toBeTruthy();
    expect(
      within(await rowOf("Pipe 2in")).getByTestIdWithText(
        REVERSE_CELL_TEST_IDS.daysLeftText,
        uiText.mergeLog.oneDayLeft,
      ),
    ).toBeTruthy();
    expect(
      within(await rowOf("Pipe 1in")).getByTestIdWithText(
        REVERSE_CELL_TEST_IDS.reversedBadge,
        uiText.mergeLog.reversed,
      ),
    ).toBeTruthy();
    expect(
      within(await rowOf("PVC pipe 1")).getByTestIdWithText(
        REVERSE_CELL_TEST_IDS.expiredText,
        uiText.mergeLog.closed,
      ),
    ).toBeTruthy();
  });

  it("reverses an open merge with a reason, then reloads", async () => {
    const { fake, onReversed } = await openLog();
    const row = await rowOf("Pipe PVC one inch");

    await userEvent.click(within(row).getByTestId(REVERSE_CELL_TEST_IDS.reverseButton));
    await userEvent.type(within(row).getByTestId(REVERSE_CELL_TEST_IDS.reasonInput), "Mistake");
    await userEvent.click(within(row).getByTestId(REVERSE_CELL_TEST_IDS.confirmReverseButton));

    const sent = fake.calls.find((call) => call.commandName === "items.merge.reverse")!
      .input as ItemsMergeReverseInput;
    expect(sent).toEqual({ mergeLogId: "open", reason: "Mistake" });
    expect(onReversed).toHaveBeenCalled();
    expect(fake.calls.filter((call) => call.commandName === "items.merge.list")).toHaveLength(2);
  });
});

describe("reversalDaysLeft (spec 002 T051)", () => {
  it("counts part of a day as a day, and nothing once the window has closed", () => {
    expect(reversalDaysLeft(NOW + 29.5 * DAY_MS, NOW)).toBe(30);
    expect(reversalDaysLeft(NOW - 1, NOW)).toBe(0);
    expect(reversalDaysLeft(null, NOW)).toBe(0);
  });
});

describe("MergeLogDialog says when the reason is missing (issue 269)", () => {
  it("marks the empty reason box after Confirm, and clears on edit", async () => {
    await openLog();
    const row = await rowOf("Pipe PVC one inch");
    await userEvent.click(within(row).getByTestId(REVERSE_CELL_TEST_IDS.reverseButton));
    const reasonBox = () => within(row).getByTestId(REVERSE_CELL_TEST_IDS.reasonInput);
    expect(reasonBox().getAttribute("aria-invalid")).toBeNull();

    await userEvent.click(within(row).getByTestId(REVERSE_CELL_TEST_IDS.confirmReverseButton));

    expect(errorSaidFor(reasonBox())).toContain(uiText.mergeLog.reasonRequired);
    await userEvent.type(reasonBox(), "Mistake");
    expect(reasonBox().getAttribute("aria-invalid")).toBeNull();
  });
});

describe("MergeLogDialog dates (issue 269)", () => {
  it("shows the day of each merge in the shop's own zone", async () => {
    installFakeShopos({
      "items.merge.list": () => ({
        merges: [mergeRow("morning", "Pipe 3in", { createdAt: MORNING_IN_KOLKATA_MS })],
        total: 1,
      }),
      ...NEW_YORK_SETTINGS,
    });
    renderWithTheme(<MergeLogDialog onClose={vi.fn()} onReversed={vi.fn()} />);

    const row = await rowOf("Pipe 3in");

    expect(
      await within(row).findByTestIdWithText(MERGE_LOG_ROW_TEST_IDS.dateCell, "2026-11-28"),
    ).toBeTruthy();
  });
});
