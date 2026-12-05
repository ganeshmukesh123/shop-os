import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { ImportButton } from "./ImportButton";

/** Spec 002 T080: "Import" on the Items screen opens the preview; Escape closes it. */
describe("ImportButton (spec 002 T080)", () => {
  it("opens the import preview and closes it again", async () => {
    installFakeShopos({});
    renderWithTheme(<ImportButton onImported={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: uiText.importFile.open }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
