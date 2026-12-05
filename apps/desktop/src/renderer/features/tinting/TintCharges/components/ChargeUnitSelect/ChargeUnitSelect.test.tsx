import { screen } from "@testing-library/react";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../../../shared/text/strings";
import { ChargeUnitSelect } from "./ChargeUnitSelect";

/** Spec 002 T066, owner decision 1a: each charge rule keeps its own unit, even one not listed. */
describe("ChargeUnitSelect (spec 002 T066)", () => {
  it("names a listed unit by its label", () => {
    renderWithTheme(<ChargeUnitSelect unit="litre" onChange={vi.fn()} />);

    expect(screen.getByRole("combobox", { name: uiText.tinting.charges.unit }).textContent).toBe(
      "Litre",
    );
  });

  it("keeps a stored rule in gallons as gal, not as Litre", () => {
    renderWithTheme(<ChargeUnitSelect unit="gal" onChange={vi.fn()} />);

    expect(screen.getByRole("combobox", { name: uiText.tinting.charges.unit }).textContent).toBe(
      "gal",
    );
  });
});
