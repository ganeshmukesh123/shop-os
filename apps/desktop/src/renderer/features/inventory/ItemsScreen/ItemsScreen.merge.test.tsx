import userEvent from "@testing-library/user-event";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { itemListFakes } from "../../../../../tests/helpers/itemListFakes";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { chooseRowAction } from "../../../../../tests/helpers/rowActions";
import { screen } from "../../../../../tests/helpers/testIdQueries";
import { ToastProvider } from "../../../shared/components/Toast";
import { TOAST_TEST_IDS } from "../../../shared/components/Toast/constants";
import { uiText } from "../../../shared/text/strings";
import { MERGE_DIALOG_TEST_IDS } from "../../items/MergeDialog/constants";
import { REASON_FIELD_TEST_IDS } from "../../items/MergeDialog/components/ReasonField/constants";
import { SURVIVOR_PICKER_TEST_IDS } from "../../items/MergeDialog/components/SurvivorPicker/constants";
import { ItemsScreen } from "./ItemsScreen";
import { ITEMS_SCREEN_TEST_IDS } from "./constants";

/** Spec 002 T051 from the Items screen: a merge closes its dialog, says so and reloads. */
const DUPLICATE = buildItem({ id: "tap-b", name: "Tap and Co", stockMilli: 4_000 });
// "$&" in a name: String.replace would put the matched "{survivor}" there instead
const KEEP = buildItem({ id: "tap-a", name: "Tap $& Co", stockMilli: 10_000 });

function renderScreen() {
  const fake = installFakeShopos({
    ...itemListFakes([DUPLICATE, KEEP]),
    "items.list": () => ({ items: [DUPLICATE, KEEP], total: 2 }),
    "items.merge": () => ({ mergeLog: {} as never, survivor: { ...KEEP, stockMilli: 14_000 } }),
  });
  renderWithTheme(
    <ToastProvider>
      <ItemsScreen />
    </ToastProvider>,
  );
  return fake;
}

const callsOf = (fake: ReturnType<typeof renderScreen>, commandName: string) =>
  fake.calls.filter((sent) => sent.commandName === commandName).length;

async function mergeDuplicateIntoKeep() {
  const row = (
    await screen.findByTestIdWithRole(ITEMS_SCREEN_TEST_IDS.nameRowHeader, {
      role: "rowheader",
      name: DUPLICATE.name,
    })
  ).closest("tr")!;
  await chooseRowAction(row, uiText.merge.open);
  await userEvent.type(await screen.findByTestId(SURVIVOR_PICKER_TEST_IDS.searchInput), "tap");
  await userEvent.click(await screen.findByTestId(SURVIVOR_PICKER_TEST_IDS.itemOption));
  await userEvent.type(screen.getByTestId(REASON_FIELD_TEST_IDS.reasonInput), "Entered twice");
  await userEvent.click(screen.getByTestId(MERGE_DIALOG_TEST_IDS.mergeButton));
}

describe("ItemsScreen merge (spec 002 T051)", () => {
  it("closes the dialog, says which item was kept, and reloads the list and the tiles", async () => {
    const fake = renderScreen();
    await screen.findAllByTestId(ITEMS_SCREEN_TEST_IDS.itemRow);
    const listCallsBefore = callsOf(fake, "items.listRows");
    const countCallsBefore = callsOf(fake, "items.counts");

    await mergeDuplicateIntoKeep();

    expect(
      await screen.findByTestIdWithText(TOAST_TEST_IDS.text, "Merged into Tap $& Co"),
    ).toBeTruthy();
    expect(screen.queryByTestId(MERGE_DIALOG_TEST_IDS.mergeButton)).toBeNull();
    expect(callsOf(fake, "items.listRows")).toBeGreaterThan(listCallsBefore);
    expect(callsOf(fake, "items.counts")).toBeGreaterThan(countCallsBefore);
  });
});
