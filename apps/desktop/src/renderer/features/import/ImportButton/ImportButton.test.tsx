import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ImportButton } from "./ImportButton";
import { IMPORT_BUTTON_TEST_IDS } from "./constants";
import { IMPORT_PREVIEW_TEST_IDS } from "../ImportPreview/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T080: "Import" on the Items screen opens the preview; Escape closes it. */
describe("ImportButton (spec 002 T080)", () => {
  it("opens the import preview and closes it again", async () => {
    installFakeShopos({});
    renderWithTheme(<ImportButton onImported={vi.fn()} />);

    await userEvent.click(screen.getByTestId(IMPORT_BUTTON_TEST_IDS.openButton));
    expect(
      screen.getByTestIdWithRole(IMPORT_PREVIEW_TEST_IDS.dialog, { role: "dialog" }),
    ).toBeTruthy();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByTestId(IMPORT_PREVIEW_TEST_IDS.dialog)).toBeNull();
  });
});
