import userEvent from "@testing-library/user-event";
import { waitFor } from "@testing-library/react";
import { createItemDirectly, freezeShopClock, installRealShopos } from "../../helpers/realShopos";
import { checkLedgerAfterEachTest } from "../../helpers/stockLedger";
import { renderShopApp } from "./billingHarness";
import { itemRow, openScreen } from "./inventoryHarness";
import { ITEM_ROW_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/constants";
import { ITEM_LIST_TOOLBAR_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemListToolbar/constants";
import { screen, within } from "../../helpers/testIdQueries";

/** Spec 021 T022: the Items search goes through the bill's search index (US2, FR-007). */
const BIB_TAP = {
  name: "Bib Tap Brass 15mm",
  unit: "pcs",
  pricePaise: 34_000,
  openingQtyMilli: 4_000,
};
const TEFLON_TAPE = {
  name: "Teflon Tape",
  unit: "pcs",
  pricePaise: 1_500,
  openingQtyMilli: 50_000,
};

freezeShopClock();
checkLedgerAfterEachTest();

const listedNames = () =>
  screen.queryAllByTestId(ITEM_ROW_TEST_IDS.nameText).map((nameText) => nameText.textContent);

async function searchItems(searchText: string) {
  await userEvent.type(screen.getByTestId(ITEM_LIST_TOOLBAR_TEST_IDS.searchInput), searchText);
}

describe("Items search against the database (spec 021 US2)", () => {
  it("finds Bib Tap Brass 15mm by its search name nal", async () => {
    const realShopos = installRealShopos();
    const bibTapId = await createItemDirectly(realShopos, BIB_TAP);
    const tapeId = await createItemDirectly(realShopos, TEFLON_TAPE);
    const named = await realShopos.fixture.handlers["variants.setSearchNames"]({
      variantIds: [bibTapId],
      names: [{ name: "nal", language: "hinglish", kind: "alias" }],
    });
    expect(named.ok).toBe(true);
    renderShopApp();
    await openScreen("Items");
    await itemRow("Teflon Tape");

    await searchItems("nal");

    await waitFor(() => expect(listedNames()).toEqual(["Bib Tap Brass 15mm"]));
    const { sqlite } = realShopos.fixture.testDb;
    expect(
      sqlite
        .prepare(
          "select id, display_name from item_variant where system_key is null order by display_name",
        )
        .all(),
    ).toEqual([
      { id: bibTapId, display_name: "Bib Tap Brass 15mm" },
      { id: tapeId, display_name: "Teflon Tape" },
    ]);
    expect(
      sqlite.prepare("select variant_id, name, language, kind from item_search_name").all(),
    ).toEqual([{ variant_id: bibTapId, name: "nal", language: "hinglish", kind: "alias" }]);
  });

  it("finds an item by its item code", async () => {
    const realShopos = installRealShopos();
    const bibTapId = await createItemDirectly(realShopos, BIB_TAP);
    const tapeId = await createItemDirectly(realShopos, TEFLON_TAPE);
    renderShopApp();
    await openScreen("Items");
    const tapeRow = await itemRow("Teflon Tape");
    const tapeCode = within(tapeRow)
      .getByTestId(ITEM_ROW_TEST_IDS.detailText)
      .textContent?.split(" · ")
      .at(0);

    await searchItems(tapeCode ?? "");

    await waitFor(() => expect(listedNames()).toEqual(["Teflon Tape"]));
    const { sqlite } = realShopos.fixture.testDb;
    const storedVariants = sqlite
      .prepare(
        "select id, display_name, item_code from item_variant where system_key is null order by display_name",
      )
      .all() as Array<{ id: string; display_name: string; item_code: string }>;
    expect(storedVariants).toHaveLength(2);
    expect(storedVariants[0]).toMatchObject({ id: bibTapId, display_name: "Bib Tap Brass 15mm" });
    expect(storedVariants[1]).toEqual({
      id: tapeId,
      display_name: "Teflon Tape",
      item_code: tapeCode,
    });
  });
});
