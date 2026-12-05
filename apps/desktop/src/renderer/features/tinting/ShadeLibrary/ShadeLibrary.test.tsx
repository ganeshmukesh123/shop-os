import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ITintShade } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { ShadeLibrary } from "./ShadeLibrary";

/** Spec 002 T066: the shade list says when the search failed and never "none" before an answer. */
const text = uiText.tinting.shades;

describe("ShadeLibrary (spec 002 T066)", () => {
  it("shows the error when the shade search fails", async () => {
    installFakeShopos({
      "tint.shades.search": () => {
        throw Object.assign(new Error("The shade list could not be read."), { code: "INTERNAL" });
      },
    });
    renderWithTheme(<ShadeLibrary />);

    await userEvent.type(screen.getByRole("textbox", { name: text.find }), "sky");

    expect(await screen.findByText("The shade list could not be read.")).toBeTruthy();
    expect(screen.getByText(uiText.tinting.errorLabel)).toBeTruthy();
    expect(screen.queryByText(text.none)).toBeNull();
  });

  it("does not say no shade matches before the first answer comes", async () => {
    installFakeShopos({
      "tint.shades.search": () => new Promise<{ shades: ITintShade[] }>(() => {}),
    });
    renderWithTheme(<ShadeLibrary />);

    await userEvent.type(screen.getByRole("textbox", { name: text.find }), "sky");

    expect(screen.queryByText(text.none)).toBeNull();
  });
});
