import userEvent from "@testing-library/user-event";
import type { ItemTile } from "@shopos/core";
import { renderWithTheme } from "../../../../../../../tests/helpers/renderWithTheme";
import { screen, within } from "../../../../../../../tests/helpers/testIdQueries";
import { ITEM_TILES_TEST_IDS } from "./constants";
import { ItemTiles } from "./ItemTiles";

const COUNTS = { allActive: 214, needsCorrection: 3, families: 18, inactive: 0 };

function renderTiles(chosenTile: ItemTile = "allActive", counts: typeof COUNTS | null = COUNTS) {
  const onChoose = vi.fn();
  renderWithTheme(<ItemTiles counts={counts} chosenTile={chosenTile} onChoose={onChoose} />);
  return { onChoose };
}

const tile = (label: string) =>
  screen.getByTestIdWithText(ITEM_TILES_TEST_IDS.tileButton, new RegExp(`^(⚠ )?${label}`));

describe("ItemTiles (spec 021 US1, FR-001, FR-002)", () => {
  it("shows the four tiles in order, each with its count", () => {
    renderTiles();

    expect(
      screen
        .getAllByTestId(ITEM_TILES_TEST_IDS.tileButton)
        .map((tileButton) => tileButton.textContent),
    ).toEqual(["All active items214", "⚠ Needs correction3", "Families18", "Inactive0"]);
  });

  it("marks only the chosen tile as pressed, by state and by shape", () => {
    renderTiles("needsCorrection");

    expect(tile("Needs correction").getAttribute("aria-pressed")).toBe("true");
    expect(tile("Needs correction").className).toContain("shopos-item-tile-chosen");
    expect(tile("All active items").getAttribute("aria-pressed")).toBe("false");
    expect(tile("All active items").className).not.toContain("shopos-item-tile-chosen");
  });

  it("chooses a tile by click, and by Enter on the keyboard", async () => {
    const { onChoose } = renderTiles();

    await userEvent.click(tile("Inactive"));
    tile("Families").focus();
    await userEvent.keyboard("{Enter}");

    expect(onChoose.mock.calls).toEqual([["inactive"], ["families"]]);
  });

  it("can choose a tile with a count of 0", async () => {
    const { onChoose } = renderTiles();

    await userEvent.click(tile("Inactive"));

    expect(within(tile("Inactive")).getByTestId(ITEM_TILES_TEST_IDS.countText).textContent).toBe(
      "0",
    );
    expect(onChoose).toHaveBeenCalledWith("inactive");
  });

  it("shows a dash for each count until the counts arrive", () => {
    renderTiles("allActive", null);

    expect(
      screen
        .getAllByTestId(ITEM_TILES_TEST_IDS.countText)
        .map((countText) => countText.textContent),
    ).toEqual(["–", "–", "–", "–"]);
  });

  it("names the group for screen readers", () => {
    renderTiles();

    expect(screen.getByRole("group", { name: "Show items" })).toBeTruthy();
  });
});
