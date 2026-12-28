import { ITEM_TILES } from "@shopos/core";

/** Ids the tests use to find this component's elements (shopos-testing, "Finding elements"). */
export const ITEM_TILES_TEST_IDS = {
  group: "item-tiles-group",
  tileButton: "item-tiles-tile-button",
  countText: "item-tiles-count-text",
} as const;

/** The tiles in the order of spec 021 FR-001. */
export const TILE_ORDER = ITEM_TILES;
