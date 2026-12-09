import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { InventoryService } from "../InventoryService";
import { SearchService } from "../search";
import { ItemListService } from "./ItemListService";

/** Spec 021 T004 and T012: the service behind items.counts and items.listRows. */
let testDb: ITestDb;
let itemList: ItemListService;
let inventory: InventoryService;

beforeEach(() => {
  testDb = createTestDb();
  itemList = new ItemListService(testDb.db, testDb.ctx, new SearchService(testDb.db, testDb.ctx));
  inventory = new InventoryService(testDb.db, testDb.ctx);
});

const addItem = (name: string) =>
  inventory.createItem({ name, unit: "pcs", pricePaise: 3_500, openingQtyMilli: 5_000 }).item;

describe("ItemListService", () => {
  it("counts the tiles", () => {
    addItem("Anchor switch 6A");
    const tubeLight = addItem("Tube Light 40W");
    inventory.updateItem({ id: tubeLight.id, active: false });

    expect(itemList.counts({})).toEqual({
      allActive: 1,
      needsCorrection: 0,
      families: 0,
      inactive: 1,
    });
  });

  it("lists the chosen tile's page", () => {
    addItem("Anchor switch 6A");
    const tubeLight = addItem("Tube Light 40W");
    inventory.updateItem({ id: tubeLight.id, active: false });

    const inactivePage = itemList.listRows({
      tile: "inactive",
      view: "flat",
      limit: 200,
      offset: 0,
    });

    expect(inactivePage.rows.map((row) => row.name)).toEqual(["Tube Light 40W"]);
    expect(inactivePage.total).toBe(1);
  });

  it("refuses a page of no rows", () => {
    const listEmptyPage = () =>
      itemList.listRows({ tile: "allActive", view: "flat", limit: 0, offset: 0 });

    expect(listEmptyPage).toThrow();
  });
});
