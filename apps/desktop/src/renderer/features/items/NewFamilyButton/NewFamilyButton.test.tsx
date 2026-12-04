import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { NewFamilyButton } from "./NewFamilyButton";

/** Spec 002 US1: the Items screen opens the new-family form, with the shop's lists loaded. */
function renderButton() {
  const fake = installFakeShopos({
    "catalogue.units.list": () => ({
      units: [{ code: "pcs", label: "Pieces", dimension: "count", allowDecimal: false }],
    }),
    "catalogue.categories.list": () => ({ categories: [] }),
    "catalogue.brands.list": () => ({
      brands: [{ id: "brand-1", name: "Supreme" }],
    }),
  });
  const onSaved = vi.fn();
  renderWithTheme(<NewFamilyButton onSaved={onSaved} />);
  return { fake, onSaved };
}

describe("NewFamilyButton (spec 002 US1)", () => {
  it("opens the new-family form with the shop's units and brands", async () => {
    const { fake } = renderButton();

    await userEvent.click(screen.getByRole("button", { name: uiText.family.open }));
    const dialog = await screen.findByRole("dialog", { name: uiText.family.addTitle });
    await userEvent.click(await screen.findByRole("combobox", { name: uiText.family.brand }));

    expect(dialog).toBeTruthy();
    expect(await screen.findByRole("option", { name: "Supreme" })).toBeTruthy();
    expect(fake.calls.map((sent) => sent.commandName)).toEqual(
      expect.arrayContaining(["catalogue.units.list", "catalogue.brands.list"]),
    );
  });

  it("shows loading, then explains how to retry a failed catalogue request", async () => {
    let failFirstRequest = () => {};
    const loadBrands = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            failFirstRequest = () => reject(new Error("Could not load brands"));
          }),
      )
      .mockResolvedValue({ brands: [{ id: "brand-1", name: "Supreme" }] });
    installFakeShopos({
      "catalogue.units.list": () => ({ units: [] }),
      "catalogue.categories.list": () => ({ categories: [] }),
      "catalogue.brands.list": loadBrands,
    });
    renderWithTheme(<NewFamilyButton onSaved={vi.fn()} />);
    const openButton = () => screen.getByRole("button", { name: uiText.family.open });
    const dialog = () => within(screen.getByRole("dialog", { name: uiText.family.addTitle }));

    await userEvent.click(openButton());
    expect(dialog().getByRole("status").textContent).toContain(uiText.common.loading);
    failFirstRequest();
    expect((await dialog().findByRole("alert")).textContent).toContain("Could not load brands");
    expect(dialog().getByRole("alert").textContent).toContain(uiText.family.catalogueRetryHint);
    expect(dialog().queryByRole("status")).toBeNull();
    expect(dialog().queryByRole("combobox", { name: uiText.family.brand })).toBeNull();

    await userEvent.click(dialog().getByRole("button", { name: uiText.common.close }));
    await userEvent.click(openButton());
    await userEvent.click(await dialog().findByRole("combobox", { name: uiText.family.brand }));

    expect(await screen.findByRole("option", { name: "Supreme" })).toBeTruthy();
    expect(loadBrands).toHaveBeenCalledTimes(2);
  });

  it("loads nothing until it is opened", () => {
    const { fake } = renderButton();

    expect(fake.calls).toEqual([]);
  });
});
