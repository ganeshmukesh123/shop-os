import userEvent from "@testing-library/user-event";
import { Table } from "@radix-ui/themes";
import type { IDraftLine, IDraftLineResult } from "@shopos/core";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { BillLineRow } from "./BillLineRow";
import { BILL_LINE_ROW_TEST_IDS } from "./constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

const BILL_LINE: IDraftLine = {
  key: "line-1",
  itemId: "item-2",
  name: "Pipe",
  unit: "pcs",
  allowsDecimal: false,
  qty: "0",
  rate: "120",
  disc: "",
  discMode: "rupees",
};

function renderRow(result: IDraftLineResult = { amountPaise: 24000, error: null }) {
  const onChange = vi.fn();
  const onRemove = vi.fn();
  const onEnterQty = vi.fn();
  renderWithTheme(
    <Table.Root>
      <Table.Body>
        <BillLineRow
          line={{ ...BILL_LINE, qty: "2" }}
          result={result}
          onChange={onChange}
          onRemove={onRemove}
          onEnterQty={onEnterQty}
        />
      </Table.Body>
    </Table.Root>,
  );
  return { onChange, onRemove, onEnterQty };
}

describe("BillLineRow: the cashier's keys and clicks", () => {
  it("shows the line amount in rupees", () => {
    renderRow();
    expect(screen.getByTestIdWithText(BILL_LINE_ROW_TEST_IDS.amountText, "₹240.00")).toBeTruthy();
  });

  it("shows a dash instead of an amount when the line is invalid", () => {
    renderRow({ amountPaise: null, error: "Quantity must be more than 0" });
    expect(screen.getByTestIdWithText(BILL_LINE_ROW_TEST_IDS.amountText, "–")).toBeTruthy();
  });

  it("reports each typed field as a change to that field only (a focused number is replaced)", async () => {
    const { onChange } = renderRow();

    await userEvent.type(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput), "5");
    await userEvent.type(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput), "1");
    await userEvent.type(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.discountInput), "9");

    expect(onChange.mock.calls).toEqual([
      [{ qty: "5" }],
      [{ rate: "1", isManualPrice: true, priceSource: "manual" }],
      [{ disc: "9" }],
    ]);
  });

  it("moves on when Enter is pressed in the quantity box", async () => {
    const { onEnterQty } = renderRow();

    await userEvent.type(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput), "{Enter}");

    expect(onEnterQty).toHaveBeenCalledTimes(1);
  });

  it("switches the discount between rupees and percent", async () => {
    const { onChange } = renderRow();

    await userEvent.click(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.percentDiscountOption));

    expect(onChange).toHaveBeenCalledWith({ discMode: "percent" });
  });

  it("removes the line when Remove is pressed", async () => {
    const { onRemove } = renderRow();

    await userEvent.click(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.removeButton));

    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});

describe("BillLineRow (design guidelines 5.1, PRD NFR-011)", () => {
  it("a bill line with a problem says Error, the item and the reason", () => {
    renderWithTheme(
      <Table.Root>
        <Table.Body>
          <BillLineRow
            line={BILL_LINE}
            result={{ amountPaise: null, error: "Quantity must be more than 0" }}
            onChange={() => {}}
            onRemove={() => {}}
            onEnterQty={() => {}}
          />
        </Table.Body>
      </Table.Root>,
    );

    expect(screen.getByTestId(BILL_LINE_ROW_TEST_IDS.errorMessage).textContent).toBe(
      "Error Pipe: Quantity must be more than 0",
    );
  });
});

describe("BillLineRow marks the box that is wrong (issue 269)", () => {
  const boxes = () => ({
    qty: screen.getByTestId(BILL_LINE_ROW_TEST_IDS.qtyInput),
    rate: screen.getByTestId(BILL_LINE_ROW_TEST_IDS.rateInput),
    discount: screen.getByTestId(BILL_LINE_ROW_TEST_IDS.discountInput),
  });

  it.each([
    ["qty", "Quantity must be more than 0"],
    ["rate", "Enter the rate in rupees"],
    ["discount", "Enter the discount in rupees"],
  ] as const)("marks only the %s box and points it at the line's message", (field, error) => {
    renderRow({ amountPaise: null, error, errorField: field });

    const marked = Object.entries(boxes()).filter(([, box]) => errorSaidFor(box) !== null);

    expect(marked.map(([name]) => name)).toEqual([field]);
    expect(errorSaidFor(boxes()[field])).toContain(error);
  });

  it("marks nothing when the error is about the line as a whole, or there is none", () => {
    renderRow({ amountPaise: null, error: "Invalid line" });

    expect(Object.values(boxes()).map((box) => box.getAttribute("aria-invalid"))).toEqual([
      null,
      null,
      null,
    ]);
  });
});
