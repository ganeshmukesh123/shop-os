import { cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  evaluateDraft,
  type IRoundedBillTotal,
  type IDraftBill,
  type IDraftLine,
} from "@shopos/core";
import { errorSaidFor } from "../../../../../../../tests/helpers/errorSaidFor";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { emptyForm, type IBillForm } from "../../../billForm";
import { BillSummaryPanel } from "./BillSummaryPanel";
import { BILL_SUMMARY_PANEL_TEST_IDS } from "./constants";
import { ROUND_OFF_LINE_TEST_IDS } from "../../../RoundOffLine/constants";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";

const PIPE_LINE: IDraftLine = {
  key: "line-1",
  itemId: "item-1",
  name: "Pipe 20mm",
  unit: "pcs",
  allowsDecimal: false,
  qty: "2",
  rate: "120",
  disc: "",
  discMode: "rupees",
};

function buildForm(draftPatch: Partial<IDraftBill> = {}): IBillForm {
  const startingForm = emptyForm();
  return {
    ...startingForm,
    draft: { ...startingForm.draft, lines: [PIPE_LINE], ...draftPatch },
  };
}

function renderPanel(
  form: IBillForm,
  overrides: Partial<{ isSaving: boolean; roundedTotal: IRoundedBillTotal }> = {},
) {
  const evaluation = evaluateDraft(form.draft);
  // Unless a test says otherwise, the shop does not round: the panel shows the exact total.
  const exactTotal = { roundOffPaise: 0, roundedTotalPaise: evaluation.grandTotalPaise };
  const callbacks = {
    onFormChange: vi.fn(),
    onDraftChange: vi.fn(),
    onClear: vi.fn(),
    onSave: vi.fn(),
  };
  renderWithTheme(
    <BillSummaryPanel
      form={form}
      evaluation={evaluation}
      roundedTotal={overrides.roundedTotal ?? exactTotal}
      isSaving={overrides.isSaving ?? false}
      {...callbacks}
    />,
  );
  return callbacks;
}

describe("BillSummaryPanel", () => {
  it("shows the lines total and the grand total in rupees", () => {
    renderPanel(buildForm());

    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹240.00",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.linesTotalText,
        (_text, element) => element?.textContent === "Total: ₹240.00",
      ),
    ).toBeTruthy();
  });

  it("shows the discount taken off, and the lower grand total", () => {
    renderPanel(buildForm({ billDisc: "40" }));

    expect(
      screen.getByTestIdWithText(BILL_SUMMARY_PANEL_TEST_IDS.billDiscountText, "-₹40.00"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹200.00",
      ),
    ).toBeTruthy();
  });

  it("shows the round-off and the rounded grand total it is given (FR-010a)", () => {
    // ₹240.00 less a ₹0.40 discount is ₹239.60; the shop rounds, so ₹240.00 with +₹0.40.
    renderPanel(buildForm({ billDisc: "0.40" }), {
      roundedTotal: { roundOffPaise: 40, roundedTotalPaise: 24000 },
    });

    expect(
      screen.getByTestIdWithText(ROUND_OFF_LINE_TEST_IDS.roundOffText, "Round off: +₹0.40"),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        BILL_SUMMARY_PANEL_TEST_IDS.grandTotalText,
        "Grand total: ₹240.00",
      ),
    ).toBeTruthy();
  });

  it("says Error and the reason when the discount is more than the total", () => {
    renderPanel(buildForm({ billDisc: "500" }));

    const errorMessage = screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.errorMessage);
    expect(errorMessage.textContent).toMatch(/^Error /);
  });

  it("calls onSave when Save bill is pressed on a valid bill", async () => {
    const callbacks = renderPanel(buildForm());
    await userEvent.click(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton));
    expect(callbacks.onSave).toHaveBeenCalledTimes(1);
  });

  it("keeps Save disabled for an empty bill", () => {
    renderPanel({ ...emptyForm() });

    expect(
      (screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.saveButton) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("keeps Clear bill disabled for an empty bill", async () => {
    renderPanel({ ...emptyForm() });
    expect(
      (screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.clearButton) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("calls onClear when Clear bill is pressed on a bill with lines", async () => {
    const callbacks = renderPanel(buildForm());

    await userEvent.click(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.clearButton));

    expect(callbacks.onClear).toHaveBeenCalledTimes(1);
  });

  it("reports the typed customer name and the typed discount", async () => {
    const callbacks = renderPanel(buildForm());

    await userEvent.type(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.customerNameInput), "A");
    await userEvent.type(screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.billDiscountInput), "5");

    expect(callbacks.onFormChange).toHaveBeenCalledWith({ customerName: "A" });
    expect(callbacks.onDraftChange).toHaveBeenCalledWith({ billDisc: "5" });
  });
});

describe("BillSummaryPanel marks the bill discount box that is wrong (issue 269)", () => {
  const discountBox = () => screen.getByTestId(BILL_SUMMARY_PANEL_TEST_IDS.billDiscountInput);

  it("marks the box and points it at the message when the discount cannot be read", () => {
    renderPanel(buildForm({ billDisc: "abc" }));

    expect(errorSaidFor(discountBox())).toContain("Enter the bill discount in rupees");
  });

  it("marks nothing for a good discount, nor when only a line needs fixing", () => {
    renderPanel(buildForm({ billDisc: "10" }));
    expect(discountBox().getAttribute("aria-invalid")).toBeNull();

    cleanup();
    renderPanel(buildForm({ lines: [{ ...PIPE_LINE, qty: "0" }] }));

    expect(discountBox().getAttribute("aria-invalid")).toBeNull();
  });
});
