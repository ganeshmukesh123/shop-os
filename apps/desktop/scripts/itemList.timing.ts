import type { ItemListView, NewVariantInput } from "@shopos/core";
import { createTestDb } from "../tests/helpers/testDb";
import { FamilyService } from "../src/main/services/families";
import { ItemListService } from "../src/main/services/itemList";
import { SearchService } from "../src/main/services/search";

/**
 * Spec 021 T027, research O2: items.counts and the first items.listRows page with 50,000 items in
 * 3,000 families must each take under 0.2 s (NFR-001). Run: pnpm --filter @shopos/desktop bench:items
 */
const FAMILY_COUNT = Number(process.env.BENCH_FAMILIES ?? 3_000);
const ITEMS_PER_FAMILY = Number(process.env.BENCH_ITEMS_PER_FAMILY ?? 17);
/** A By family page near the end: OFFSET makes SQLite group and sort every row before it */
const DEEP_OFFSET = Math.max(0, FAMILY_COUNT - 200);
const TARGET_MILLIS = 200;

const pack = (familyNumber: number, packNumber: number): NewVariantInput => ({
  axes: { size: `${packNumber} mm`, colour: `Shade ${familyNumber}` },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise: 1_000 + packNumber * 100,
  openingQtyMilli: packNumber === 1 ? 0 : 5_000,
  sealedPackOnly: false,
  isSerialTracked: false,
});

function timeMillis(work: () => unknown): number {
  const startedAt = performance.now();
  work();
  return Math.round(performance.now() - startedAt);
}

/** FAMILY_COUNT families of ITEMS_PER_FAMILY items each, through the real family service. */
function buildFamilies(testDb: ReturnType<typeof createTestDb>): void {
  const families = new FamilyService(testDb.db, testDb.ctx);
  Array.from({ length: FAMILY_COUNT }, (_unused, familyIndex) =>
    families.create({
      family: {
        name: `Family ${String(familyIndex).padStart(4, "0")}`,
        kind: "general",
        spec: {},
        axisKeys: ["size", "colour"],
      },
      variants: Array.from({ length: ITEMS_PER_FAMILY }, (_alsoUnused, packIndex) =>
        pack(familyIndex, packIndex + 1),
      ),
    }),
  );
}

function timeTheList(testDb: ReturnType<typeof createTestDb>) {
  const search = new SearchService(testDb.db, testDb.ctx);
  const itemList = new ItemListService(testDb.db, testDb.ctx, search);
  const firstPage = (view: ItemListView, query?: string) => () =>
    itemList.listRows({ tile: "allActive", view, query, limit: 200, offset: 0 });
  return {
    counts: timeMillis(() => itemList.counts({})),
    flatFirstPage: timeMillis(firstPage("flat")),
    byFamilyFirstPage: timeMillis(firstPage("byFamily")),
    familiesTile: timeMillis(() =>
      itemList.listRows({ tile: "families", view: "byFamily", limit: 200, offset: 0 }),
    ),
    searchByFamily: timeMillis(firstPage("byFamily", "family 01")),
    // "mm" is in every item's size, so every item and every family matches
    broadSearchByFamily: timeMillis(firstPage("byFamily", "mm")),
    broadSearchFlat: timeMillis(firstPage("flat", "mm")),
    deepPageByFamily: timeMillis(() =>
      itemList.listRows({ tile: "allActive", view: "byFamily", limit: 200, offset: DEEP_OFFSET }),
    ),
  };
}

it(`times the Items list with ${FAMILY_COUNT} families of ${ITEMS_PER_FAMILY} items`, () => {
  const testDb = createTestDb();
  const buildMillis = timeMillis(() => buildFamilies(testDb));

  const timings = timeTheList(testDb);

  process.stdout.write(
    `ITEM LIST TIMINGS (ms): ${JSON.stringify({ build: buildMillis, ...timings })}\n`,
  );
  expect(Math.max(...Object.values(timings))).toBeLessThan(TARGET_MILLIS);
});
