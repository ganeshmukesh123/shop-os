import type { IItemHistoryEvent } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { NEW_YORK_SETTINGS } from "../../../../../tests/helpers/shopTimeZone";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { ItemHistory } from "./ItemHistory";
import { HISTORY_TABLE_TEST_IDS } from "./components/HistoryTable/constants";
import { ITEM_HISTORY_TEST_IDS } from "./constants";
import { screen, within } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T096 (OD-7): an item's history in words, with a merged item's rows marked. */
const PIPE = buildItem({ id: "pipe-a", name: "PVC Pipe 1 inch" });
const AT = new Date("2026-11-29T10:00:00+05:30").getTime();
const EVENTS: IItemHistoryEvent[] = [
  { at: AT, kind: "merge", qtyMilli: 3_000, billNo: null, note: null, variantId: "pipe-a" },
  {
    at: AT - 1,
    kind: "bill",
    qtyMilli: -1_000,
    billNo: "C1/26-27/000004",
    note: null,
    variantId: "pipe-b",
  },
  {
    at: AT - 2,
    kind: "adjustment",
    qtyMilli: 5_000,
    billNo: null,
    note: "Delivery",
    variantId: "pipe-a",
  },
];

describe("ItemHistory (spec 002 T096)", () => {
  it("lists each change with what it was, the quantity, the bill or note, and a merged item's rows", async () => {
    installFakeShopos({ "items.history": () => ({ events: EVENTS }) });
    renderWithTheme(<ItemHistory item={PIPE} onClose={vi.fn()} />);
    const text = uiText.history;

    const rows = await screen.findAllByRole("row");
    const bill = rows.find((row) => row.textContent?.includes("C1/26-27/000004"))!;

    expect(
      within(bill).getByTestIdWithText(HISTORY_TABLE_TEST_IDS.kindRowHeader, text.kinds.bill),
    ).toBeTruthy();
    expect(
      within(bill).getByTestIdWithText(HISTORY_TABLE_TEST_IDS.quantityCell, "-1"),
    ).toBeTruthy();
    expect(
      within(bill).getByTestIdWithText(HISTORY_TABLE_TEST_IDS.mergedNoteText, text.fromMerged),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(HISTORY_TABLE_TEST_IDS.referenceCell, "Delivery"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(HISTORY_TABLE_TEST_IDS.kindRowHeader, text.kinds.merge),
    ).toBeTruthy();
  });

  it("says when the item has no history yet", async () => {
    installFakeShopos({ "items.history": () => ({ events: [] }) });
    renderWithTheme(<ItemHistory item={PIPE} onClose={vi.fn()} />);

    expect(
      await screen.findByTestIdWithText(ITEM_HISTORY_TEST_IDS.emptyText, uiText.history.empty),
    ).toBeTruthy();
  });
});

describe("ItemHistory dates (issue 269)", () => {
  it("shows the date in Kolkata unless the shop's zone is another", async () => {
    installFakeShopos({ "items.history": () => ({ events: EVENTS }) });
    renderWithTheme(<ItemHistory item={PIPE} onClose={vi.fn()} />);

    expect(
      (await screen.findAllByTestIdWithText(HISTORY_TABLE_TEST_IDS.dateCell, "2026-11-29")).length,
    ).toBeGreaterThan(0);
  });

  it("shows the date in the shop's own zone: 10:00 in Kolkata is still the 28th in New York", async () => {
    installFakeShopos({ "items.history": () => ({ events: EVENTS }), ...NEW_YORK_SETTINGS });
    renderWithTheme(<ItemHistory item={PIPE} onClose={vi.fn()} />);

    expect(
      (await screen.findAllByTestIdWithText(HISTORY_TABLE_TEST_IDS.dateCell, "2026-11-28")).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByTestIdWithText(HISTORY_TABLE_TEST_IDS.dateCell, "2026-11-29")).toBeNull();
  });
});
