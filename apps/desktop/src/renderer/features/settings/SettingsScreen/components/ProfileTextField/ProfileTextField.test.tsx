import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { ProfileTextField } from "./ProfileTextField";
import { PROFILE_TEXT_FIELD_TEST_IDS } from "./constants";

describe("ProfileTextField", () => {
  it("shows the value under its label and reports the typed text", async () => {
    const onTextChange = vi.fn();
    renderWithTheme(
      <ProfileTextField
        label="Phone"
        value="98"
        placeholder="10-digit mobile number"
        maxLength={20}
        onTextChange={onTextChange}
      />,
    );

    await userEvent.type(screen.getByTestId(PROFILE_TEXT_FIELD_TEST_IDS.input), "7");

    expect(onTextChange).toHaveBeenCalledWith("987");
  });

  it("stops the owner typing past the limit", () => {
    renderWithTheme(
      <ProfileTextField
        label="Series"
        value=""
        placeholder="e.g. C1"
        maxLength={8}
        onTextChange={() => {}}
      />,
    );

    expect(
      (screen.getByTestId(PROFILE_TEXT_FIELD_TEST_IDS.input) as HTMLInputElement).maxLength,
    ).toBe(8);
  });
});
