import userEvent from "@testing-library/user-event";
import type { IItem, ItemsMergeInput } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { uiText } from "../../../shared/text/strings";
import { MergeDialog } from "./MergeDialog";
import { SURVIVOR_PICKER_TEST_IDS } from "./components/SurvivorPicker/constants";
import { MERGE_PREVIEW_TEST_IDS } from "./components/MergePreview/constants";
import { MERGE_DIALOG_TEST_IDS } from "./constants";
import { REASON_FIELD_TEST_IDS } from "./components/ReasonField/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** Spec 002 T051 (FR-008, research D6): merge a duplicate into the item to keep. */
const DUPLICATE: IItem = buildItem({ id: "pipe-b", name: "Pipe PVC one inch", stockMilli: 4_000 });
const KEEP: IItem = buildItem({ id: "pipe-a", name: "PVC Pipe 1 inch", stockMilli: 10_000 });
const WIRE: IItem = buildItem({ id: "wire", name: "Pipe wire", unit: "metre", stockMilli: 90_000 });

function renderMergeDialog() {
  const fake = installFakeShopos({
    "items.list": () => ({ items: [DUPLICATE, KEEP, WIRE], total: 3 }),
    "items.merge": () => ({
      mergeLog: {} as never,
      survivor: { ...KEEP, stockMilli: 14_000 },
    }),
  });
  const onMerged = vi.fn();
  renderWithTheme(<MergeDialog item={DUPLICATE} onClose={vi.fn()} onMerged={onMerged} />);
  return { fake, onMerged };
}

async function chooseKeep() {
  await userEvent.type(screen.getByTestId(SURVIVOR_PICKER_TEST_IDS.searchInput), "pipe");
  await userEvent.click(await screen.findByTestId(SURVIVOR_PICKER_TEST_IDS.itemOption));
}

describe("MergeDialog (spec 002 T051)", () => {
  it("offers only other items counted in the same unit", async () => {
    renderMergeDialog();

    await chooseKeep();

    // The duplicate itself and the wire (metre, not pcs) are not offered
    expect(screen.getAllByTestId(SURVIVOR_PICKER_TEST_IDS.itemOption)).toHaveLength(1);
    expect(screen.queryByRole("radio", { name: "Pipe wire" })).toBeNull();
  });

  it("shows what moves before merging: 4 pcs, giving 14 pcs, old bills unchanged", async () => {
    renderMergeDialog();

    await chooseKeep();

    expect(
      screen.getByTestIdWithText(
        MERGE_PREVIEW_TEST_IDS.movesText,
        "4 pcs move to PVC Pipe 1 inch, which will then have 14 pcs.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        MERGE_PREVIEW_TEST_IDS.billsStayText,
        uiText.merge.billsStay.replace("{item}", "Pipe PVC one inch"),
      ),
    ).toBeTruthy();
  });

  it("needs a reason, then merges the duplicate into the chosen item", async () => {
    const { fake, onMerged } = renderMergeDialog();
    await chooseKeep();

    await userEvent.click(screen.getByTestId(MERGE_DIALOG_TEST_IDS.mergeButton));
    expect(
      await screen.findByTestIdWithText(
        REASON_FIELD_TEST_IDS.errorMessage,
        uiText.merge.reasonRequired,
      ),
    ).toBeTruthy();
    expect(fake.calls.some((sent) => sent.commandName === "items.merge")).toBe(false);

    await userEvent.type(screen.getByTestId(REASON_FIELD_TEST_IDS.reasonInput), "Entered twice");
    await userEvent.click(screen.getByTestId(MERGE_DIALOG_TEST_IDS.mergeButton));

    const sent = fake.calls.find((call) => call.commandName === "items.merge")!
      .input as ItemsMergeInput;
    expect(sent).toEqual({ survivorId: "pipe-a", mergedId: "pipe-b", reason: "Entered twice" });
    expect(onMerged).toHaveBeenCalledWith(
      expect.objectContaining({ id: "pipe-a", stockMilli: 14_000 }),
    );
  });
});
