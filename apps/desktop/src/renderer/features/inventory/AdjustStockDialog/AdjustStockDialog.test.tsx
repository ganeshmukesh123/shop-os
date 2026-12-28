import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IItem } from "@shopos/core";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { buildItem, NEGATIVE_INACTIVE_ITEM } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { AdjustStockDialog } from "./AdjustStockDialog";
import { ADJUST_STOCK_DIALOG_TEST_IDS } from "./constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

function renderAdjustDialog(item: IItem, handlers: FakeCommandHandlers = {}) {
  const fakeShopos = installFakeShopos(handlers);
  const outcomes: string[] = [];
  renderWithTheme(
    <ToastProvider>
      <AdjustStockDialog
        item={item}
        onClose={() => outcomes.push("closed")}
        onDone={() => outcomes.push("done")}
      />
    </ToastProvider>,
  );
  return { fakeShopos, outcomes };
}

const PIPE = buildItem();
const SAVED_ADJUSTMENT = { "stock.adjust": () => ({ item: PIPE, movement: null }) };
const quantityBox = () => screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.quantityInput);
const noteBox = () => screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.noteInput);
const adjustInputs = (calls: { commandName: string; input: unknown }[]) =>
  calls.filter((call) => call.commandName === "stock.adjust").map((call) => call.input);

describe("AdjustStockDialog (design guidelines 5.1, PRD NFR-011)", () => {
  it("an adjustment without a note says Error and what is missing", async () => {
    renderAdjustDialog(NEGATIVE_INACTIVE_ITEM);

    await userEvent.type(quantityBox(), "5");
    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));

    expect((await screen.findByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.errorMessage)).textContent).toBe(
      "Error A note is required",
    );
  });
});

describe("AdjustStockDialog saves every change as a movement with a note (US-1, FR-006)", () => {
  it("shows the current stock of 10 pcs", () => {
    renderAdjustDialog(PIPE);

    expect(
      screen.getByTestIdWithText(
        ADJUST_STOCK_DIALOG_TEST_IDS.currentStockText,
        "Current stock: 10 pcs",
      ),
    ).toBeTruthy();
  });

  it("removes 3 pcs with a minus sign in add mode", async () => {
    const { fakeShopos, outcomes } = renderAdjustDialog(PIPE, SAVED_ADJUSTMENT);
    await userEvent.type(quantityBox(), "-3");
    await userEvent.type(noteBox(), "Broken in store");

    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));

    await waitFor(() => expect(outcomes).toEqual(["done"]));
    expect(adjustInputs(fakeShopos.calls)).toEqual([
      { itemId: "item-pipe", mode: "add", quantityMilli: -3_000, note: "Broken in store" },
    ]);
  });

  it("sets stock to a counted 8 pcs, saving with Enter", async () => {
    const { fakeShopos } = renderAdjustDialog(PIPE, SAVED_ADJUSTMENT);
    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.setOption));
    await userEvent.type(noteBox(), "Counted");

    await userEvent.type(quantityBox(), "8{Enter}");

    await waitFor(() =>
      expect(adjustInputs(fakeShopos.calls)).toEqual([
        { itemId: "item-pipe", mode: "set", quantityMilli: 8_000, note: "Counted" },
      ]),
    );
  });

  it("does not accept a minus sign when setting stock", async () => {
    renderAdjustDialog(PIPE);
    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.setOption));
    await userEvent.type(quantityBox(), "-3");

    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));

    expect(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.errorMessage).textContent).toBe(
      "Error Enter a quantity, for example 5 or 2.5",
    );
  });

  it("shows the reason when the adjustment is refused, and stays open", async () => {
    const { outcomes } = renderAdjustDialog(PIPE);
    await userEvent.type(quantityBox(), "5");
    await userEvent.type(noteBox(), "New box");

    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));

    expect((await screen.findByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.errorMessage)).textContent).toBe(
      "Error no fake for stock.adjust",
    );
    expect(outcomes).toEqual([]);
  });

  it("closes on Cancel and on Escape", async () => {
    const { outcomes } = renderAdjustDialog(PIPE);

    await userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.cancelButton));
    await userEvent.keyboard("{Escape}");

    expect(outcomes).toEqual(["closed", "closed"]);
  });
});

describe("AdjustStockDialog says which field is wrong (issue 269)", () => {
  const save = () => userEvent.click(screen.getByTestId(ADJUST_STOCK_DIALOG_TEST_IDS.saveButton));

  it("marks neither field before Save", () => {
    renderAdjustDialog(PIPE);

    expect(quantityBox().getAttribute("aria-invalid")).toBeNull();
    expect(noteBox().getAttribute("aria-invalid")).toBeNull();
  });

  it("marks an unreadable quantity, clears on edit, and does not re-mark mid-edit", async () => {
    renderAdjustDialog(PIPE);

    await userEvent.type(quantityBox(), "five");
    await save();

    expect(errorSaidFor(quantityBox())).toContain("Enter a quantity");
    expect(noteBox().getAttribute("aria-invalid")).toBeNull();
    await userEvent.clear(quantityBox());
    expect(quantityBox().getAttribute("aria-invalid")).toBeNull();
  });

  it("marks the missing note until it is typed", async () => {
    renderAdjustDialog(PIPE);

    await userEvent.type(quantityBox(), "5");
    await save();

    expect(errorSaidFor(noteBox())).toContain("A note is required");
    expect(quantityBox().getAttribute("aria-invalid")).toBeNull();
    await userEvent.type(noteBox(), "Counted again");
    expect(noteBox().getAttribute("aria-invalid")).toBeNull();
  });
});
