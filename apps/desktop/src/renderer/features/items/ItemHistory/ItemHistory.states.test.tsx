import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { ItemHistory } from "./ItemHistory";
import { ITEM_HISTORY_TEST_IDS } from "./constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T096: a new item has no history yet; a failed read says why; Escape closes. */
const PIPE = buildItem({ id: "pipe-a", name: "PVC Pipe 1 inch" });

describe("ItemHistory states (spec 002 T096)", () => {
  it("says so when the item has no history yet", async () => {
    installFakeShopos({ "items.history": () => ({ events: [] }) });
    renderWithTheme(<ItemHistory item={PIPE} onClose={vi.fn()} />);

    expect(
      await screen.findByTestIdWithText(ITEM_HISTORY_TEST_IDS.emptyText, uiText.history.empty),
    ).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows why the history could not be read", async () => {
    installFakeShopos({
      "items.history": () => {
        throw Object.assign(new Error("The item was not found"), { code: "NOT_FOUND" });
      },
    });
    renderWithTheme(<ItemHistory item={PIPE} onClose={vi.fn()} />);

    expect(
      await screen.findByTestIdWithText(
        ITEM_HISTORY_TEST_IDS.errorMessage,
        "The item was not found",
      ),
    ).toBeTruthy();
  });

  it("closes on Escape", async () => {
    installFakeShopos({ "items.history": () => ({ events: [] }) });
    const onClose = vi.fn();
    renderWithTheme(<ItemHistory item={PIPE} onClose={onClose} />);
    await screen.findByTestIdWithText(ITEM_HISTORY_TEST_IDS.emptyText, uiText.history.empty);

    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
