import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ImportPreview } from "./ImportPreview";

/** Spec 002 T080: Escape closes the import dialog without reading or saving anything. */
describe("ImportPreview closing (spec 002 T080)", () => {
  it("closes on Escape and calls nothing", async () => {
    const fake = installFakeShopos({});
    const onClose = vi.fn();
    renderWithTheme(<ImportPreview onClose={onClose} onDone={vi.fn()} />);

    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fake.calls).toEqual([]);
  });
});
