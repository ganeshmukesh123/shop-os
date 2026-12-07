import type { IItem } from "@shopos/core";
import { SearchService } from "../../src/main/services/search";
import { buildHandlersFixture } from "../helpers/handlersFixture";

/**
 * Spec 002 T024: the search index lives with the services and the item commands keep it current,
 * so an item created or changed at the counter is found by the next search.
 */
async function createThroughCommand(
  fixture: ReturnType<typeof buildHandlersFixture>,
  name: string,
): Promise<IItem> {
  const result = await fixture.handlers["items.create"]({
    name,
    unit: "pcs",
    pricePaise: 4_500,
    openingQtyMilli: 0,
  });
  if (!result.ok) throw new Error(result.message);
  return result.data.item;
}

const foundIds = (fixture: ReturnType<typeof buildHandlersFixture>, query: string) =>
  fixture.services.search.search(query).map((searchResult) => searchResult.id);

describe("the item commands keep search current (spec 002 T024)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("finds an item the moment items.create saves it", async () => {
    const fixture = buildHandlersFixture();

    const elbow = await createThroughCommand(fixture, "Elbow 1 inch");

    expect(foundIds(fixture, "elbow")).toEqual([elbow.id]);
  });

  it("finds a renamed item by its new name after items.update", async () => {
    const fixture = buildHandlersFixture();
    const elbow = await createThroughCommand(fixture, "Elbow 1 inch");

    await fixture.handlers["items.update"]({ id: elbow.id, name: "Bend 1 inch" });

    expect(foundIds(fixture, "bend")).toEqual([elbow.id]);
    expect(foundIds(fixture, "elbow")).toEqual([]);
  });

  it("drops an item deactivated through items.update", async () => {
    const fixture = buildHandlersFixture();
    const elbow = await createThroughCommand(fixture, "Elbow 1 inch");

    await fixture.handlers["items.update"]({ id: elbow.id, active: false });

    expect(foundIds(fixture, "elbow")).toEqual([]);
  });

  it("returns the created item when the index refresh fails and recovers on rebuild", async () => {
    const fixture = buildHandlersFixture();
    vi.spyOn(fixture.services.search, "refreshVariant").mockImplementationOnce(() => {
      throw new Error("Search source unavailable");
    });
    const logWarning = vi.spyOn(console, "warn").mockImplementation(() => {});

    const elbow = await createThroughCommand(fixture, "Elbow 1 inch");

    expect(elbow.name).toBe("Elbow 1 inch");
    expect(logWarning).toHaveBeenCalledOnce();
    const rebuiltSearch = new SearchService(fixture.testDb.db, fixture.testDb.ctx);
    expect(rebuiltSearch.search("elbow").map((entry) => entry.id)).toEqual([elbow.id]);
  });

  it("returns the updated item when the index refresh fails", async () => {
    const fixture = buildHandlersFixture();
    const elbow = await createThroughCommand(fixture, "Elbow 1 inch");
    vi.spyOn(fixture.services.search, "refreshVariant").mockImplementationOnce(() => {
      throw new Error("Search source unavailable");
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const updated = await fixture.handlers["items.update"]({ id: elbow.id, name: "Bend 1 inch" });

    expect(updated).toMatchObject({
      ok: true,
      data: { item: { id: elbow.id, name: "Bend 1 inch" } },
    });
    const rebuiltSearch = new SearchService(fixture.testDb.db, fixture.testDb.ctx);
    expect(rebuiltSearch.search("bend").map((entry) => entry.id)).toEqual([elbow.id]);
  });

  it("leaves search unchanged when a command is refused", async () => {
    const fixture = buildHandlersFixture();
    await createThroughCommand(fixture, "Elbow 1 inch");

    const duplicate = await fixture.handlers["items.create"]({
      name: "Elbow 1 inch",
      unit: "pcs",
      pricePaise: 4_500,
      openingQtyMilli: 0,
    });

    expect(duplicate.ok).toBe(false);
    expect(foundIds(fixture, "elbow")).toHaveLength(1);
  });
});
