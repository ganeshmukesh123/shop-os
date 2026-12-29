import userEvent from "@testing-library/user-event";
import { waitFor } from "@testing-library/react";
import type { NewVariantInput } from "@shopos/core";
import { freezeShopClock, installRealShopos, type IRealShopos } from "../../helpers/realShopos";
import { checkLedgerAfterEachTest } from "../../helpers/stockLedger";
import { renderShopApp } from "./billingHarness";
import { openScreen } from "./inventoryHarness";
import { FAMILY_GRID_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/FamilyGrid/constants";
import { FAMILY_ROW_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemList/components/FamilyRow/constants";
import { ITEM_TILES_TEST_IDS } from "../../../src/renderer/features/inventory/ItemsScreen/components/ItemTiles/constants";
import { FAMILY_ATTRIBUTE_VALUES_TEST_IDS } from "../../../src/renderer/features/items/EditFamilyDialog/components/FamilyAttributeValues/constants";
import { FAMILY_ITEMS_TABLE_TEST_IDS } from "../../../src/renderer/features/items/EditFamilyDialog/components/FamilyItemsTable/constants";
import { EDIT_FAMILY_DIALOG_TEST_IDS } from "../../../src/renderer/features/items/EditFamilyDialog/constants";
import { screen } from "../../helpers/testIdQueries";

/** Spec 021 T053: Edit family against the real handlers and SQLite (quickstart 9 and 11). */
checkLedgerAfterEachTest();

beforeEach(() => {
  freezeShopClock();
});

afterEach(() => {
  vi.useRealTimers();
});

/** One Apex pack at ₹1,420.00 with 10 pcs. */
const pack = (base: string, size: string): NewVariantInput => ({
  axes: { base_type: base, pack_size: size },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 142_000,
  openingQtyMilli: 10_000,
  sealedPackOnly: false,
  isSerialTracked: false,
});

/** Apex Exterior Emulsion: APX1 and APX2 in 1 L and 4 L. */
async function createApex(realShopos: IRealShopos) {
  const created = await realShopos.fixture.handlers["families.create"]({
    family: {
      name: "Apex Exterior Emulsion",
      kind: "general",
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants: [pack("APX1", "1 L"), pack("APX1", "4 L"), pack("APX2", "1 L"), pack("APX2", "4 L")],
  });
  if (!created.ok) throw new Error(created.message);
  return created.data;
}

const field = (testId: string, name: string) =>
  screen.getByTestIdWithRole(testId, { role: "textbox", name });

async function openEditFamily(openGridFirst = false) {
  renderShopApp();
  await openScreen("Items");
  if (openGridFirst) {
    await userEvent.click(await screen.findByTestId(FAMILY_ROW_TEST_IDS.toggleButton));
    await screen.findByTestIdWithRole(FAMILY_GRID_TEST_IDS.cellButton, {
      role: "button",
      name: /^APX1 4 L: 1,420\.00, 10 pcs$/,
    });
  }
  await userEvent.click(await screen.findByTestId(FAMILY_ROW_TEST_IDS.editFamilyButton));
  await screen.findAllByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput);
}

const tileCount = (label: string) =>
  screen
    .getAllByTestId(ITEM_TILES_TEST_IDS.tileButton)
    .find((tile) => tile.textContent?.includes(label))
    ?.querySelector(`[data-testid="${ITEM_TILES_TEST_IDS.countText}"]`)?.textContent;

/** Types 10 L as a new pack size, then lists its combinations. */
async function addTenLitre() {
  await userEvent.type(
    field(FAMILY_ATTRIBUTE_VALUES_TEST_IDS.newValueInput, "Add Pack size values"),
    "10 L",
  );
  await userEvent.click(
    screen.getByTestId(FAMILY_ATTRIBUTE_VALUES_TEST_IDS.showCombinationsButton),
  );
  await screen.findAllByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.newBadge);
}

async function priceNewPack(item: string) {
  await userEvent.type(field(FAMILY_ITEMS_TABLE_TEST_IDS.priceInput, `Price of ${item}`), "3400");
}

async function typeOpening(item: string, opening: string) {
  await userEvent.type(
    field(FAMILY_ITEMS_TABLE_TEST_IDS.openingInput, `Opening stock of ${item}`),
    opening,
  );
}

const variantRows = (realShopos: IRealShopos) =>
  realShopos.fixture.testDb.sqlite
    .prepare(
      "select display_name, selling_price_paise, is_active from item_variant where system_key is null order by display_name",
    )
    .all();

describe("Edit family against the database (spec 021 US4)", () => {
  it("saves a price, an unticked item and a new size with its opening stock together (quickstart 9)", async () => {
    const realShopos = installRealShopos();
    await createApex(realShopos);
    await openEditFamily(true);
    expect(tileCount("All active items")).toBe("4");
    expect(tileCount("Inactive")).toBe("0");

    const apx1FourLitre = field(
      FAMILY_ITEMS_TABLE_TEST_IDS.priceInput,
      "Price of Apex Exterior Emulsion APX1 4 L",
    );
    await userEvent.clear(apx1FourLitre);
    await userEvent.type(apx1FourLitre, "1450");
    await userEvent.click(
      screen.getByTestIdWithRole(FAMILY_ITEMS_TABLE_TEST_IDS.activeCheckbox, {
        role: "checkbox",
        name: "Sell Apex Exterior Emulsion APX2 4 L",
      }),
    );
    await addTenLitre();
    await priceNewPack("APX1 10 L");
    await typeOpening("APX1 10 L", "2");
    await priceNewPack("APX2 10 L");

    expect(screen.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.summaryText).textContent).toBe(
      "1 price changed · 1 deactivated · 2 new",
    );
    await userEvent.click(screen.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.saveButton));

    await waitFor(() =>
      expect(screen.queryByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.dialog)).toBeNull(),
    );
    // Already-open grid stays open (FR-012) and refreshes alongside tile counts and FamilyRow (T052).
    expect(
      await screen.findByTestIdWithRole(FAMILY_GRID_TEST_IDS.cellButton, {
        role: "button",
        name: /^APX1 4 L: 1,450\.00, 10 pcs$/,
      }),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithRole(FAMILY_GRID_TEST_IDS.cellButton, {
        role: "button",
        name: /^APX1 10 L: 3,400\.00, 2 pcs$/,
      }),
    ).toBeTruthy();
    expect(
      screen.getByTestIdWithRole(FAMILY_GRID_TEST_IDS.cellButton, {
        role: "button",
        name: /APX2 4 L.*Inactive/,
      }),
    ).toBeTruthy();
    await waitFor(() => expect(tileCount("All active items")).toBe("5"));
    expect(tileCount("Inactive")).toBe("1");
    expect(screen.getByTestId(FAMILY_ROW_TEST_IDS.detailText).textContent).toContain("5 items");
    expect(screen.getByTestId(FAMILY_ROW_TEST_IDS.priceText).textContent).toBe(
      "1,420.00 – 3,400.00",
    );
    expect(variantRows(realShopos)).toEqual([
      {
        display_name: "Apex Exterior Emulsion APX1 1 L",
        selling_price_paise: 142_000,
        is_active: 1,
      },
      {
        display_name: "Apex Exterior Emulsion APX1 10 L",
        selling_price_paise: 340_000,
        is_active: 1,
      },
      {
        display_name: "Apex Exterior Emulsion APX1 4 L",
        selling_price_paise: 145_000,
        is_active: 1,
      },
      {
        display_name: "Apex Exterior Emulsion APX2 1 L",
        selling_price_paise: 142_000,
        is_active: 1,
      },
      {
        display_name: "Apex Exterior Emulsion APX2 10 L",
        selling_price_paise: 340_000,
        is_active: 1,
      },
      {
        display_name: "Apex Exterior Emulsion APX2 4 L",
        selling_price_paise: 142_000,
        is_active: 0,
      },
    ]);
    expect(
      realShopos.countRows("stock_movement", "movement_type = 'opening' and qty_base_milli = 2000"),
    ).toBe(1);
  });

  it("saves nothing when another person added the same size first, and says why on its row (quickstart 11)", async () => {
    const realShopos = installRealShopos();
    const apex = await createApex(realShopos);
    await openEditFamily();
    const addedMeanwhile = await realShopos.fixture.handlers["families.addVariants"]({
      familyId: apex.family.id,
      variants: [{ ...pack("APX1", "10 L"), openingQtyMilli: 0 }],
    });
    expect(addedMeanwhile.ok).toBe(true);

    await addTenLitre();
    await priceNewPack("APX1 10 L");
    await typeOpening("APX1 10 L", "2");
    await priceNewPack("APX2 10 L");
    await typeOpening("APX2 10 L", "2");
    await userEvent.click(screen.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.saveButton));

    expect((await screen.findByTestId(FAMILY_ITEMS_TABLE_TEST_IDS.rowErrorText)).textContent).toBe(
      "The family already has an item with these values.",
    );
    expect(screen.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.dialog)).toBeTruthy();
    expect(realShopos.countRows("item_variant", "display_name like '%APX2 10 L'")).toBe(0);
    expect(realShopos.countRows("stock_movement", "qty_base_milli = 2000")).toBe(0);

    await userEvent.click(screen.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.closeButton));
    await userEvent.click(screen.getByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.discardButton));
    await waitFor(() =>
      expect(screen.queryByTestId(EDIT_FAMILY_DIALOG_TEST_IDS.dialog)).toBeNull(),
    );
  });
});
