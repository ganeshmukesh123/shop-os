import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { ItemsScreen } from "./ItemsScreen";

/** Spec 002 T051: after a merge from a row, the screen says what the item was merged into. */
const DUPLICATE = buildItem({ id: "pipe-b", name: "Pipe PVC one inch", stockMilli: 4_000 });
const KEEP = buildItem({ id: "pipe-a", name: "PVC Pipe $& 1 inch", stockMilli: 10_000 });

describe("ItemsScreen merge (spec 002 T051)", () => {
  it("shows the toast with the kept item's name exactly as typed, and reloads the list", async () => {
    const fake = installFakeShopos({
      "items.list": () => ({ items: [DUPLICATE, KEEP], total: 2 }),
      "items.merge": () => ({ mergeLog: {} as never, survivor: KEEP }),
    });
    renderWithTheme(
      <ToastProvider>
        <ItemsScreen />
      </ToastProvider>,
    );
    const row = (await screen.findByRole("rowheader", { name: "Pipe PVC one inch" })).closest(
      "tr",
    )!;
    await userEvent.click(within(row).getByRole("button", { name: uiText.merge.open }));
    await userEvent.type(
      await screen.findByRole("textbox", { name: uiText.merge.findSurvivor }),
      "pipe",
    );
    await userEvent.click(await screen.findByRole("radio", { name: "PVC Pipe $& 1 inch" }));
    await userEvent.type(
      screen.getByRole("textbox", { name: uiText.merge.reason }),
      "Entered twice",
    );

    await userEvent.click(screen.getByRole("button", { name: uiText.merge.merge }));

    expect(
      await screen.findByText(fillText(uiText.merge.merged, { survivor: "PVC Pipe $& 1 inch" })),
    ).toBeTruthy();
    expect(fake.calls.filter((call) => call.commandName === "items.list").length).toBeGreaterThan(
      1,
    );
  });
});
