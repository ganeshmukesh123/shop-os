import { waitFor } from "@testing-library/react";
import {
  createItemDirectly,
  freezeShopClock,
  installRealShopos,
  type IRealShopos,
} from "../../helpers/realShopos";
import { checkLedgerAfterEachTest, readSignedMovements } from "../../helpers/stockLedger";
import { PIPE, renderShopApp, stockOf } from "./billingHarness";
import { chooseTile, itemRow, navigation, openScreen, tileCount } from "./inventoryHarness";
import { SIDE_MENU_TEST_IDS } from "../../../src/renderer/app/SideMenu/constants";
import { ITEMS_SCREEN_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/constants";
import { ITEM_ROW_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/constants";
import { chooseRowAction } from "../../helpers/rowActions";
import { screen, within } from "../../helpers/testIdQueries";

/** Spec 021 T016: the tiles against the real handlers and SQLite (screen to database). */
const PUTTY_KNIFE = { name: "Putty Knife", unit: "pcs", pricePaise: 6_000, openingQtyMilli: 0 };
const TUBE_LIGHT = { name: "Tube Light 40W", unit: "pcs", pricePaise: 25_000, openingQtyMilli: 0 };

// The ledger check restores real time after each test, so the clock is frozen again before each
beforeEach(() => freezeShopClock());
checkLedgerAfterEachTest();

/** One Putty Knife sold with none in stock: it goes to -1 pcs (FR-STK-007). */
async function sellBelowZero(realShopos: IRealShopos) {
  const puttyKnifeId = await createItemDirectly(realShopos, PUTTY_KNIFE);
  const saved = await realShopos.fixture.handlers["bills.save"]({
    clientBillId: crypto.randomUUID(),
    paymentMode: "cash",
    billDiscountPaise: 0,
    lines: [{ itemId: puttyKnifeId, quantityMilli: 1_000, ratePaise: 6_000, lineDiscountPaise: 0 }],
  });
  expect(saved.ok).toBe(true);
}

async function deactivateDirectly(realShopos: IRealShopos, itemId: string) {
  const updated = await realShopos.fixture.handlers["items.update"]({ id: itemId, active: false });
  expect(updated.ok).toBe(true);
}

describe("Items tiles against the database (spec 021 US1)", () => {
  it("counts a sale below zero in the tile and in the side menu alike (FR-023)", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, PIPE);
    await sellBelowZero(realShopos);
    renderShopApp();

    await openScreen("Items");

    await waitFor(() => expect(tileCount("Needs correction")).toBe("1"));
    expect(tileCount("All active items")).toBe("2");
    expect(within(navigation()).getByTestId(SIDE_MENU_TEST_IDS.countBadge).textContent).toContain(
      "1",
    );
    await chooseTile("Needs correction");
    expect(await itemRow("Putty Knife")).toBeTruthy();
    expect(screen.queryAllByTestId(ITEM_ROW_TEST_IDS.nameText)).toHaveLength(1);
    expect(await stockOf(realShopos, "Putty Knife")).toBe(-1_000);
    expect(
      readSignedMovements(realShopos).filter((movement) => movement.movementType === "sale"),
    ).toMatchObject([{ signedMilli: -1_000 }]);
  });

  it("moves the counts at once when an inactive item is reactivated", async () => {
    const realShopos = installRealShopos();
    await createItemDirectly(realShopos, PIPE);
    await deactivateDirectly(realShopos, await createItemDirectly(realShopos, TUBE_LIGHT));
    renderShopApp();
    await openScreen("Items");
    await chooseTile("Inactive");

    await chooseRowAction(await itemRow("Tube Light 40W"), "Reactivate");

    await waitFor(() => expect(tileCount("Inactive")).toBe("0"));
    expect(tileCount("All active items")).toBe("2");
    expect(
      await screen.findByTestIdWithText(ITEMS_SCREEN_TEST_IDS.emptyText, "No inactive items."),
    ).toBeTruthy();
    expect(realShopos.countRows("item_variant", "is_active = 1 and system_key is null")).toBe(2);
  });
});
