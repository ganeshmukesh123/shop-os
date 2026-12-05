import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { LabelPrint } from "./LabelPrint";

/** Spec 002 T081: Escape closes the label dialog without printing anything. */
describe("LabelPrint closing (spec 002 T081)", () => {
  it("closes on Escape and sends nothing to the printer", async () => {
    const fake = installFakeShopos({ "items.list": () => ({ items: [], total: 0 }) });
    const onClose = vi.fn();
    renderWithTheme(<LabelPrint onClose={onClose} onDone={vi.fn()} />);

    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fake.calls.some((call) => call.commandName.startsWith("labels."))).toBe(false);
  });
});
