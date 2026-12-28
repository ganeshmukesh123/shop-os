import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { TintCharges } from "./TintCharges";
import { CHARGE_ROW_TEST_IDS } from "./components/ChargeRow/constants";
import { TINT_CHARGES_TEST_IDS } from "./constants";
import { useTintCharges } from "./hooks/useTintCharges";

/** Issue 269: the pack size or charge that is missing is marked, and clears when typed. */
const text = uiText.tinting.charges;

function ChargesScreen(): ReactNode {
  const charges = useTintCharges();
  return <TintCharges charges={charges} />;
}

async function openWithOneEmptyRow(onSave?: () => never) {
  installFakeShopos({
    "tint.charges.list": () => ({ rules: [] }),
    "tint.charges.save": onSave ?? ((input) => ({ rules: input.rules })),
  });
  renderWithTheme(
    <ToastProvider>
      <ChargesScreen />
    </ToastProvider>,
  );
  const addRow = await screen.findByTestId(TINT_CHARGES_TEST_IDS.addAPackSizeButton);
  await userEvent.click(addRow);
}

function boxAt(boxes: HTMLElement[], index: number): HTMLElement {
  const found = boxes[index];
  if (!found) throw new Error(`Expected box at index ${index}`);
  return found;
}

describe("TintCharges marks the box that is wrong (issue 269)", () => {
  const sizeBox = (index = 0) =>
    boxAt(
      screen.getAllByTestIdWithRole(CHARGE_ROW_TEST_IDS.packSizeInput, {
        role: "textbox",
        name: text.packSize,
      }),
      index,
    );
  const chargeBox = (index = 0) =>
    boxAt(
      screen.getAllByTestIdWithRole(CHARGE_ROW_TEST_IDS.chargeInput, {
        role: "textbox",
        name: text.charge,
      }),
      index,
    );

  it("marks nothing before Save", async () => {
    await openWithOneEmptyRow();

    expect(sizeBox().getAttribute("aria-invalid")).toBeNull();
    expect(chargeBox().getAttribute("aria-invalid")).toBeNull();
  });

  it("marks the empty size and charge, clears when typed, and leaves a new row unmarked", async () => {
    await openWithOneEmptyRow();

    await userEvent.click(screen.getByTestId(TINT_CHARGES_TEST_IDS.saveChargesButton));

    expect(errorSaidFor(sizeBox())).toContain(text.incomplete);
    expect(errorSaidFor(chargeBox())).toContain(text.incomplete);
    await userEvent.type(sizeBox(), "4");
    expect(sizeBox().getAttribute("aria-invalid")).toBeNull();
    expect(chargeBox().getAttribute("aria-invalid")).toBe("true");

    await userEvent.type(chargeBox(), "60");
    expect(chargeBox().getAttribute("aria-invalid")).toBeNull();
    expect(screen.queryByTestId(TINT_CHARGES_TEST_IDS.errorMessage)).toBeNull();

    await userEvent.click(screen.getByTestId(TINT_CHARGES_TEST_IDS.addAPackSizeButton));
    expect(sizeBox(1).getAttribute("aria-invalid")).toBeNull();
    expect(chargeBox(1).getAttribute("aria-invalid")).toBeNull();
  });

  it("never marks boxes as invalid for a server save error", async () => {
    await openWithOneEmptyRow(() => {
      throw new Error("Could not save charges");
    });

    await userEvent.type(sizeBox(), "4");
    await userEvent.type(chargeBox(), "60");
    await userEvent.click(screen.getByTestId(TINT_CHARGES_TEST_IDS.saveChargesButton));

    expect((await screen.findByTestId(TINT_CHARGES_TEST_IDS.errorMessage)).textContent).toContain(
      "Could not save charges",
    );
    expect(sizeBox().getAttribute("aria-invalid")).toBeNull();
    expect(chargeBox().getAttribute("aria-invalid")).toBeNull();
  });
});
