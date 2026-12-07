import userEvent from "@testing-library/user-event";
import { evaluateDraft, type IDraftLine } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { BillLinesTable } from "./BillLinesTable";
import { BILL_LINES_TABLE_TEST_IDS } from "./constants";
import { BILL_LINE_ROW_TEST_IDS } from "../../../BillLineRow/constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

function buildLine(lineKey: string, itemName: string, quantityText: string): IDraftLine {
  return {
    key: lineKey,
    itemId: `item-${lineKey}`,
    name: itemName,
    unit: "pcs",
    allowsDecimal: false,
    qty: quantityText,
    rate: "120",
    disc: "",
    discMode: "rupees",
  };
}

function renderTable(lines: IDraftLine[]) {
  const callbacks = {
    onLineChange: vi.fn(),
    onLineRemove: vi.fn(),
    onEnterQty: vi.fn(),
    onQtyFieldRef: vi.fn(),
  };
  const { lines: results } = evaluateDraft({ lines, billDisc: "", billDiscMode: "rupees" });
  renderWithTheme(<BillLinesTable lines={lines} results={results} {...callbacks} />);
  return callbacks;
}

describe("BillLinesTable", () => {
  it("shows a hint, and no table, when the bill has no lines yet", () => {
    renderTable([]);

    expect(
      screen.getByTestIdWithText(
        BILL_LINES_TABLE_TEST_IDS.emptyText,
        "Search for an item above to start the bill.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows the column words and one row per line, each with its amount", () => {
    renderTable([buildLine("a", "Pipe 20mm", "2"), buildLine("b", "Elbow", "1")]);

    ["Item", "Qty", "Rate (₹)", "Discount", "Amount"].forEach((columnWord) =>
      expect(screen.getByRole("columnheader", { name: columnWord })).toBeTruthy(),
    );
    expect(screen.getByTestIdWithText(BILL_LINE_ROW_TEST_IDS.amountText, "₹240.00")).toBeTruthy();
    expect(screen.getByTestIdWithText(BILL_LINE_ROW_TEST_IDS.amountText, "₹120.00")).toBeTruthy();
    expect(
      screen.getByTestIdWithRole(BILL_LINE_ROW_TEST_IDS.qtyInput, {
        role: "textbox",
        name: "Qty Elbow",
      }),
    ).toBeTruthy();
  });

  it("reports an edit with the key of the line it belongs to (focus selects the old value, so typing replaces it)", async () => {
    const callbacks = renderTable([buildLine("a", "Pipe 20mm", "2"), buildLine("b", "Elbow", "1")]);

    await userEvent.type(
      screen.getByTestIdWithRole(BILL_LINE_ROW_TEST_IDS.qtyInput, {
        role: "textbox",
        name: "Qty Elbow",
      }),
      "5",
    );

    expect(callbacks.onLineChange).toHaveBeenCalledWith("b", { qty: "5" });
  });

  it("reports which line to remove", async () => {
    const callbacks = renderTable([buildLine("a", "Pipe 20mm", "2"), buildLine("b", "Elbow", "1")]);

    await userEvent.click(
      screen.getByTestIdWithRole(BILL_LINE_ROW_TEST_IDS.removeButton, {
        role: "button",
        name: "Remove Pipe 20mm",
      }),
    );

    expect(callbacks.onLineRemove).toHaveBeenCalledWith("a");
  });

  it("calls onEnterQty when Enter is pressed in a quantity field", async () => {
    const callbacks = renderTable([buildLine("a", "Pipe 20mm", "2")]);

    await userEvent.type(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput), "{Enter}");

    expect(callbacks.onEnterQty).toHaveBeenCalledTimes(1);
  });

  it("hands each quantity field to the screen under its line key", () => {
    const callbacks = renderTable([buildLine("a", "Pipe 20mm", "2")]);

    expect(callbacks.onQtyFieldRef).toHaveBeenCalledWith("a", expect.any(HTMLInputElement));
  });
});
