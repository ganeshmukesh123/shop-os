import { buildItem } from "../../../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen } from "../../../../../../../tests/helpers/testIdQueries";
import { MERGE_PREVIEW_TEST_IDS } from "./constants";
import { MergePreview } from "./MergePreview";

describe("MergePreview with names that look like patterns (issue 269)", () => {
  it("shows both item names exactly as the shop typed them", () => {
    const merged = buildItem({ id: "clamp-b", name: "Clamp $& 1in", stockMilli: 4_000 });
    const survivor = buildItem({ id: "clamp-a", name: "Clamp {total}", stockMilli: 10_000 });

    renderWithTheme(<MergePreview merged={merged} survivor={survivor} />);

    expect(
      screen.getByTestIdWithText(
        MERGE_PREVIEW_TEST_IDS.movesText,
        "4 pcs move to Clamp {total}, which will then have 14 pcs.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithText(
        MERGE_PREVIEW_TEST_IDS.billsStayText,
        /Bills already saved keep showing Clamp \$& 1in\./,
      ),
    ).toBeTruthy();
  });
});
