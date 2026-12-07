import { z } from "zod";

/** The Items screen's four tiles (spec 021 FR-001, research D10). */
export const ITEM_TILES = ["allActive", "needsCorrection", "families", "inactive"] as const;
export type ItemTile = (typeof ITEM_TILES)[number];

/** "By family" folds families of two or more items into one row; "Flat list" never does (FR-008). */
export const ITEM_LIST_VIEWS = ["byFamily", "flat"] as const;
export type ItemListView = (typeof ITEM_LIST_VIEWS)[number];

export const ITEM_LIST_MAX_PAGE_ROWS = 500;
export const ITEM_LIST_MAX_QUERY_LENGTH = 80;

export const itemsCountsInput = z.object({}).strict();
export type ItemsCountsInput = z.infer<typeof itemsCountsInput>;

export const itemsListRowsInput = z
  .object({
    tile: z.enum(ITEM_TILES),
    view: z.enum(ITEM_LIST_VIEWS),
    query: z.string().trim().max(ITEM_LIST_MAX_QUERY_LENGTH).optional(),
    limit: z.number().int().min(1).max(ITEM_LIST_MAX_PAGE_ROWS),
    offset: z.number().int().min(0),
  })
  .strict();
export type ItemsListRowsInput = z.infer<typeof itemsListRowsInput>;

/** items.counts: one number per tile (data-model ItemCounts). */
export interface IItemCounts {
  allActive: number;
  needsCorrection: number;
  families: number;
  inactive: number;
}

/** One item shown on its own: in the flat view, or a family of one item (data-model ItemListRow). */
export interface IItemListItemRow {
  kind: "item";
  id: string;
  name: string;
  itemCode: string;
  unit: string;
  allowsDecimal: boolean;
  pricePaise: number;
  stockMilli: number;
  isActive: boolean;
  needsCorrection: boolean;
  familyId: string;
}

/** One attribute of a family row, for "3 base paints × 2 sizes". */
export interface IFamilyRowAxis {
  key: string;
  valueCount: number;
}

/** A family with two or more items in the chosen tile, in the By family view. */
export interface IItemListFamilyRow {
  kind: "family";
  familyId: string;
  name: string;
  axes: IFamilyRowAxis[];
  itemCount: number;
  minPricePaise: number;
  maxPricePaise: number;
  /** null when the family's items do not share one unit (research D9) */
  stockMilli: number | null;
  unit: string | null;
  needsCorrectionCount: number;
  /** With a search term, the item that matched, so the grid opens at it */
  matchedVariantId: string | null;
}

export type IItemListRow = IItemListItemRow | IItemListFamilyRow;

/** A page of rows as a repository reads it. */
export interface IItemListRowPage {
  rows: IItemListRow[];
  /** Rows in the whole tile, not items */
  total: number;
}

export interface IItemListPage extends IItemListRowPage {
  /** Items those rows hold: a family row counts its items ("5 items in 2 rows") */
  itemTotal: number;
}

/** Items the rows hold: one for an item row, its item count for a family row. */
export const countItemsInRows = (rows: readonly IItemListRow[]): number =>
  rows.reduce((itemSum, row) => itemSum + (row.kind === "family" ? row.itemCount : 1), 0);

/** The commands of spec 021 (contracts/ipc-commands.md): name -> [input, data]. */
export interface IItemListCommandMap {
  "items.counts": [ItemsCountsInput, IItemCounts];
  "items.listRows": [ItemsListRowsInput, IItemListPage];
}

export const ITEM_LIST_COMMAND_NAMES = [
  "items.counts",
  "items.listRows",
] as const satisfies readonly (keyof IItemListCommandMap)[];
