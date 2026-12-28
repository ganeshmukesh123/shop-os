import userEvent from "@testing-library/user-event";
import type { IRecordedNumberGap } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { buildBill } from "../../../../../tests/helpers/billFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { BillsScreen } from "./BillsScreen";
import { BILLS_SCREEN_TEST_IDS } from "./constants";
import { LOST_IN_RESTORE_ROW_TEST_IDS } from "./components/LostInRestoreRow/constants";
import { BILL_ROW_TEST_IDS } from "./components/BillRow/constants";
import { BILLS_FILTERS_TEST_IDS } from "./components/BillsFilters/constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

const CONFIRMED_GAP: IRecordedNumberGap = {
  id: "gap-1",
  fromNumber: "C1/26-27/000121",
  toNumber: "C1/26-27/000126",
  seqFrom: 121,
  seqTo: 126,
  isEstimated: false,
  recordedAt: "2026-11-15T10:00:00.000Z",
};
const GUESSED_GAP: IRecordedNumberGap = {
  ...CONFIRMED_GAP,
  id: "gap-2",
  fromNumber: "C1/26-27/000127",
  toNumber: "C1/26-27/000226",
  seqFrom: 127,
  seqTo: 226,
  isEstimated: true,
};

function renderBillsScreen(gaps: IRecordedNumberGap[], handlers: FakeCommandHandlers = {}) {
  installFakeShopos({
    "bills.list": () => ({ bills: [buildBill()], total: 1 }),
    "bills.gaps": () => ({ gaps }),
    ...handlers,
  });
  renderWithTheme(<BillsScreen />);
}

const lostRow = async (fromNumber: string) =>
  (
    await screen.findByTestIdWithRole(LOST_IN_RESTORE_ROW_TEST_IDS.billNumbersRowHeader, {
      role: "rowheader",
      name: new RegExp(fromNumber),
    })
  ).closest("tr")!;

describe("BillsScreen: numbers lost in a restore (FR-013b, T084)", () => {
  it("says Loading until the lost numbers are read too, even when the bills came first", async () => {
    let answerGaps: (gapsResult: { gaps: IRecordedNumberGap[] }) => void = () => undefined;
    renderBillsScreen([], {
      "bills.gaps": () =>
        new Promise((resolveGaps) => {
          answerGaps = resolveGaps;
        }),
    });

    expect(
      await screen.findByTestIdWithText(BILLS_SCREEN_TEST_IDS.countText, "Loading"),
    ).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();

    answerGaps({ gaps: [CONFIRMED_GAP] });

    const row = await lostRow("000121");
    expect(
      within(row).getByTestIdWithText(
        LOST_IN_RESTORE_ROW_TEST_IDS.lostInRestoreBadge,
        "Lost in restore",
      ),
    ).toBeTruthy();
  });

  it("shows each lost run in the list with the words Lost in restore", async () => {
    renderBillsScreen([CONFIRMED_GAP]);

    const row = await lostRow("000121");

    expect(row.textContent).toContain("C1/26-27/000121 to C1/26-27/000126");
    expect(
      within(row).getByTestIdWithText(
        LOST_IN_RESTORE_ROW_TEST_IDS.lostInRestoreBadge,
        "Lost in restore",
      ),
    ).toBeTruthy();
    expect(screen.getByTestId(BILL_ROW_TEST_IDS.openButton)).toBeTruthy();
  });

  it("says when the run is only a block of 100 that was guessed, and not for a confirmed one", async () => {
    renderBillsScreen([CONFIRMED_GAP, GUESSED_GAP]);

    const guessedRow = await lostRow("000127");
    const confirmedRow = await lostRow("000121");

    expect(
      within(guessedRow).getByTestIdWithText(
        LOST_IN_RESTORE_ROW_TEST_IDS.blockText,
        /block of 100 numbers/,
      ),
    ).toBeTruthy();
    expect(
      within(confirmedRow).queryByTestIdWithText(
        LOST_IN_RESTORE_ROW_TEST_IDS.blockText,
        /block of 100 numbers/,
      ),
    ).toBeNull();
  });

  it("shows no lost-number row when a restore lost nothing", async () => {
    renderBillsScreen([]);

    await screen.findByTestId(BILL_ROW_TEST_IDS.openButton);

    expect(
      screen.queryByTestIdWithText(
        LOST_IN_RESTORE_ROW_TEST_IDS.lostInRestoreBadge,
        "Lost in restore",
      ),
    ).toBeNull();
  });

  it("hides the lost runs while a search is typed, because they have no customer or date", async () => {
    renderBillsScreen([CONFIRMED_GAP]);
    await lostRow("000121");

    await userEvent.type(
      screen.getByTestIdWithRole(BILLS_FILTERS_TEST_IDS.filterInput, {
        role: "textbox",
        name: "Customer name",
      }),
      "ram",
    );

    expect(
      screen.queryByTestIdWithText(
        LOST_IN_RESTORE_ROW_TEST_IDS.lostInRestoreBadge,
        "Lost in restore",
      ),
    ).toBeNull();
  });

  it("shows why the lost numbers could not be read", async () => {
    renderBillsScreen([], {
      "bills.gaps": () => {
        throw Object.assign(new Error("The database is busy"), { code: "INTERNAL" });
      },
    });

    expect((await screen.findByTestId(BILLS_SCREEN_TEST_IDS.errorMessage)).textContent).toBe(
      "Error The database is busy",
    );
  });
});
