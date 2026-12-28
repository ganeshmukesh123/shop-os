import { screen } from "@testing-library/react";
import { ROLES_AND_COLOURS } from "../../../../../tests/helpers/statusRoles";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it.each(ROLES_AND_COLOURS)(
    "shows a word, never only a colour, for the %s role",
    (role, colourName) => {
      renderWithTheme(<StatusBadge role={role} label="Cancelled" />);

      const badge = screen.getByText("Cancelled");

      expect(badge.textContent).toBe("Cancelled");
      expect(badge.getAttribute("data-accent-color")).toBe(colourName);
    },
  );

  it("is soft by default, as on every screen today", () => {
    renderWithTheme(<StatusBadge role="warning" label="Late" />);

    expect(screen.getByText("Late").className).toContain("rt-variant-soft");
  });

  it("can be solid and high contrast, to stay readable on a coloured button (spec 019)", () => {
    renderWithTheme(<StatusBadge role="warning" label="3" variant="solid" highContrast />);

    const badge = screen.getByText("3");

    expect(badge.className).toContain("rt-variant-solid");
    expect(badge.className).toContain("rt-high-contrast");
  });
});
