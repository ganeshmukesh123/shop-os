import { itemsCountsInput, itemsListRowsInput } from "../../src/catalogue/itemListCommands";
import { COMMAND_NAMES } from "../../src/commands";

/** Spec 021 T011: the input schemas of items.counts and items.listRows (contracts/ipc-commands.md). */
const FIRST_PAGE = { tile: "allActive", view: "flat", limit: 200, offset: 0 };

describe("items.counts input", () => {
  it("takes nothing, and refuses an unknown field", () => {
    expect(itemsCountsInput.safeParse({}).success).toBe(true);
    expect(itemsCountsInput.safeParse({ tile: "inactive" }).success).toBe(false);
  });
});

describe("items.listRows input", () => {
  it("takes a tile, a view and a page", () => {
    expect(itemsListRowsInput.parse(FIRST_PAGE)).toEqual(FIRST_PAGE);
  });

  it("refuses a tile or a view it does not know", () => {
    expect(itemsListRowsInput.safeParse({ ...FIRST_PAGE, tile: "sold" }).success).toBe(false);
    expect(itemsListRowsInput.safeParse({ ...FIRST_PAGE, view: "grid" }).success).toBe(false);
  });

  it("keeps the page between 1 and 500 rows, from offset 0", () => {
    expect(itemsListRowsInput.safeParse({ ...FIRST_PAGE, limit: 0 }).success).toBe(false);
    expect(itemsListRowsInput.safeParse({ ...FIRST_PAGE, limit: 500 }).success).toBe(true);
    expect(itemsListRowsInput.safeParse({ ...FIRST_PAGE, limit: 501 }).success).toBe(false);
    expect(itemsListRowsInput.safeParse({ ...FIRST_PAGE, offset: -1 }).success).toBe(false);
    expect(itemsListRowsInput.safeParse({ ...FIRST_PAGE, limit: 2.5 }).success).toBe(false);
  });

  it("takes a search of at most 80 characters", () => {
    expect(itemsListRowsInput.parse({ ...FIRST_PAGE, query: " tap " }).query).toBe("tap");
    expect(itemsListRowsInput.safeParse({ ...FIRST_PAGE, query: "x".repeat(81) }).success).toBe(
      false,
    );
  });

  it("is a command the preload bridge allows", () => {
    expect(COMMAND_NAMES).toEqual(expect.arrayContaining(["items.counts", "items.listRows"]));
  });
});
