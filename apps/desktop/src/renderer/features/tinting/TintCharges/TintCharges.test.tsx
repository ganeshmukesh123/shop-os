import type { ReactNode } from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { errorSaidFor } from "../../../../../tests/helpers/errorSaidFor";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { TintCharges } from "./TintCharges";
import { useTintCharges } from "./hooks/useTintCharges";

/** Issue 269: the pack size or charge that is missing is marked, and clears when typed. */
const text = uiText.tinting.charges;

function ChargesScreen(): ReactNode {
  const charges = useTintCharges();
  return <TintCharges charges={charges} />;
}

async function openWithOneEmptyRow() {
  installFakeShopos({
    "tint.charges.list": () => ({ rules: [] }),
    "tint.charges.save": (input) => ({ rules: input.rules }),
  });
  renderWithTheme(
    <ToastProvider>
      <ChargesScreen />
    </ToastProvider>,
  );
  const addRow = await screen.findByRole("button", { name: text.addRow });
  await userEvent.click(addRow);
}

describe("TintCharges marks the box that is wrong (issue 269)", () => {
  const sizeBox = () => screen.getByRole("textbox", { name: text.packSize });
  const chargeBox = () => screen.getByRole("textbox", { name: text.charge });

  it("marks nothing before Save", async () => {
    await openWithOneEmptyRow();

    expect(sizeBox().getAttribute("aria-invalid")).toBeNull();
    expect(chargeBox().getAttribute("aria-invalid")).toBeNull();
  });

  it("marks the empty size and charge, and each clears when typed", async () => {
    await openWithOneEmptyRow();

    await userEvent.click(screen.getByRole("button", { name: text.save }));

    expect(errorSaidFor(sizeBox())).toContain(text.incomplete);
    expect(errorSaidFor(chargeBox())).toContain(text.incomplete);
    await userEvent.type(sizeBox(), "4");
    expect(sizeBox().getAttribute("aria-invalid")).toBeNull();
    expect(chargeBox().getAttribute("aria-invalid")).toBe("true");
  });
});
