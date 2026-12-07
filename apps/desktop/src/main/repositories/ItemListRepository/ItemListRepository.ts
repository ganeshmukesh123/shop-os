import { and, asc, eq, gte, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";
import type { IItemCounts, IItemListItemRow, IItemListRowPage, ItemTile } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { itemVariant } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { escapeLike } from "../ItemRepository";
import { MIN_FAMILY_ROW_ITEMS } from "./constants";

type VariantRow = typeof itemVariant.$inferSelect;

export interface ITilePage {
  tile: ItemTile;
  /** Name contains this, ignoring case (spec 021 PR 2 moves search to the search index) */
  query?: string;
  limit: number;
  offset: number;
}

const isActiveItem = eq(itemVariant.isActive, 1);
const isNotMerged = isNull(itemVariant.mergedIntoId);

const nameContains = (query: string | undefined): SQL | undefined =>
  query
    ? sql`${itemVariant.displayName} LIKE ${"%" + escapeLike(query) + "%"} ESCAPE '\\' COLLATE NOCASE`
    : undefined;

export function toItemListRow(variantRow: VariantRow): IItemListItemRow {
  return {
    kind: "item",
    id: variantRow.id,
    name: variantRow.displayName,
    itemCode: variantRow.itemCode,
    unit: variantRow.baseUom,
    allowsDecimal: variantRow.allowDecimal === 1,
    pricePaise: variantRow.sellingPricePaise,
    stockMilli: variantRow.stockMilli,
    isActive: variantRow.isActive === 1,
    needsCorrection: variantRow.stockMilli < 0,
    familyId: variantRow.familyId,
  };
}

/**
 * The Items screen's tiles and paged rows (spec 021 research D1, D10). Merged-away items are in no
 * tile; "Families" means families with two or more active items, the ones shown as a family row.
 */
export class ItemListRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  countTiles(): IItemCounts {
    return {
      allActive: this.countItems(this.conditionFor("allActive")),
      needsCorrection: this.countItems(this.conditionFor("needsCorrection")),
      families: this.familiesWithManyItems().length,
      inactive: this.countItems(this.conditionFor("inactive")),
    };
  }

  /** One page of the tile's items, by name ignoring case; total counts the whole tile. */
  listItemRows({ tile, query, limit, offset }: ITilePage): IItemListRowPage {
    const condition = and(this.conditionFor(tile), nameContains(query));
    const rows = this.databaseHandle
      .select()
      .from(itemVariant)
      .where(condition)
      .orderBy(asc(sql`${itemVariant.displayName} COLLATE NOCASE`), asc(itemVariant.id))
      .limit(limit)
      .offset(offset)
      .all();
    return { rows: rows.map(toItemListRow), total: this.countItems(condition) };
  }

  /** Every row of the tile whose name contains the search, A to Z ("Inactive" searches this way). */
  itemRowsMatchingName(query: string, tile: ItemTile): IItemListItemRow[] {
    return this.databaseHandle
      .select()
      .from(itemVariant)
      .where(and(this.conditionFor(tile), nameContains(query)))
      .orderBy(asc(sql`${itemVariant.displayName} COLLATE NOCASE`), asc(itemVariant.id))
      .all()
      .map(toItemListRow);
  }

  /** The tile's rows for these ids, in the order given (the search index's rank). */
  listItemRowsByIds(ids: readonly string[], tile: ItemTile): IItemListItemRow[] {
    const hasIds = ids.length > 0;
    if (!hasIds) {
      return [];
    }
    const rows = this.databaseHandle
      .select()
      .from(itemVariant)
      .where(and(this.conditionFor(tile), inArray(itemVariant.id, [...ids])))
      .all();
    const rowById = new Map(rows.map((variantRow) => [variantRow.id, variantRow]));
    return ids.flatMap((id) => {
      const variantRow = rowById.get(id);
      return variantRow ? [toItemListRow(variantRow)] : [];
    });
  }

  /** Items in the tile: what its family rows and lone item rows hold between them. */
  countTile(tile: ItemTile): number {
    return this.countItems(this.conditionFor(tile));
  }

  /** The tile's WHERE, so the family rows use the same rule as the counts (research D10). */
  conditionFor(tile: ItemTile): SQL | undefined {
    const inBusiness = eq(itemVariant.businessId, this.ctx.businessId);
    const conditionByTile: Record<ItemTile, () => SQL | undefined> = {
      allActive: () => and(inBusiness, isActiveItem, isNotMerged),
      needsCorrection: () =>
        and(inBusiness, isActiveItem, isNotMerged, lt(itemVariant.stockMilli, 0)),
      families: () =>
        and(
          inBusiness,
          isActiveItem,
          isNotMerged,
          inArray(itemVariant.familyId, this.familiesWithManyItemsQuery()),
        ),
      inactive: () => and(inBusiness, eq(itemVariant.isActive, 0), isNotMerged),
    };
    return conditionByTile[tile]();
  }

  private countItems(condition: SQL | undefined): number {
    return (
      this.databaseHandle
        .select({ matchingCount: sql<number>`count(*)` })
        .from(itemVariant)
        .where(condition)
        .get()?.matchingCount ?? 0
    );
  }

  /** Ids of families with two or more active items. */
  private familiesWithManyItems(): string[] {
    return this.familiesWithManyItemsQuery()
      .all()
      .map((familyRow) => familyRow.familyId);
  }

  /** The same as a subquery, so SQLite filters in one pass instead of an IN list of every id. */
  private familiesWithManyItemsQuery() {
    return this.databaseHandle
      .select({ familyId: itemVariant.familyId })
      .from(itemVariant)
      .where(and(eq(itemVariant.businessId, this.ctx.businessId), isActiveItem, isNotMerged))
      .groupBy(itemVariant.familyId)
      .having(gte(sql<number>`count(*)`, MIN_FAMILY_ROW_ITEMS));
  }
}
