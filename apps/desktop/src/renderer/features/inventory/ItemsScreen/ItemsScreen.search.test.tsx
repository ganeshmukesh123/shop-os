import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ITEM_LIST_MAX_QUERY_LENGTH, type IUnit } from "@shopos/core";
import { installFakeShopos } from "../../../../../tests/helpers/fakeShopos";
import { itemListFakes } from "../../../../../tests/helpers/itemListFakes";
import { buildItem } from "../../../../../tests/helpers/itemFixtures";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { fillAndSave } from "../../../../../tests/helpers/familyFormSteps";
import { ToastProvider } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { ItemsScreen } from "./ItemsScreen";
import { ITEM_LIST_TOOLBAR_TEST_IDS } from "./components/ItemListToolbar/constants";
import { ITEM_TILES_TEST_IDS } from "./components/ItemTiles/constants";
import { ITEMS_MORE_MENU_TEST_IDS } from "./components/ItemsMoreMenu/constants";
import { DUPLICATE_WARNING_TEST_IDS } from "../../items/FamilyForm/components/DuplicateWarning/constants";
import { screen } from "../../../../../tests/helpers/testIdQueries";

/** The search text the Items screen sends to items.listRows (spec 021 FR-008). */
const PIPE = buildItem({ id: "pipe-1", name: "PVC Pipe 1 in" });
const UNITS: IUnit[] = [{ code: "pcs", label: "Pieces", dimension: "count", allowDecimal: false }];

function renderScreen() {
  const fakeShopos = installFakeShopos({
    ...itemListFakes([PIPE], true),
    "catalogue.units.list": () => ({ units: UNITS }),
    "catalogue.categories.list": () => ({ categories: [] }),
    "catalogue.brands.list": () => ({ brands: [] }),
    "families.previewVariants": () => ({
      combinations: [{ axes: { size: "1 in" }, axisSignature: "size=1 in", displayName: "1 in" }],
    }),
    "items.checkDuplicates": () => ({
      candidates: [{ variantId: "pipe-1", displayName: "PVC Pipe 1 in", reason: "similar_name" }],
    }),
  });
  renderWithTheme(
    <ToastProvider>
      <ItemsScreen />
    </ToastProvider>,
  );
  return fakeShopos;
}

const lastListInput = (calls: { commandName: string; input: unknown }[]) =>
  calls.filter((sent) => sent.commandName === "items.listRows").at(-1)?.input;

describe("ItemsScreen search (spec 021 FR-008)", () => {
  it("takes no more search text than items.listRows accepts", async () => {
    renderScreen();

    const searchInput = screen.getByTestId(
      ITEM_LIST_TOOLBAR_TEST_IDS.searchInput,
    ) as HTMLInputElement;

    expect(searchInput.maxLength).toBe(ITEM_LIST_MAX_QUERY_LENGTH);
  });

  it("opens an existing duplicate among the active items, even from the Inactive tile", async () => {
    const fakeShopos = renderScreen();
    await userEvent.click(screen.getByTestIdWithText(ITEM_TILES_TEST_IDS.tileButton, /^Inactive/));
    await userEvent.click(await screen.findByTestId(ITEMS_MORE_MENU_TEST_IDS.moreButton));
    await userEvent.click(
      await screen.findByTestIdWithText(ITEMS_MORE_MENU_TEST_IDS.toolItem, uiText.family.open),
    );
    await fillAndSave();

    await userEvent.click(await screen.findByTestId(DUPLICATE_WARNING_TEST_IDS.openExistingButton));

    await waitFor(() =>
      expect(lastListInput(fakeShopos.calls)).toMatchObject({
        tile: "allActive",
        query: "PVC Pipe 1 in",
      }),
    );
  });
});
