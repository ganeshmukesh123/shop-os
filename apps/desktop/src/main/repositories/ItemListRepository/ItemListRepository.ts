import { and, asc, eq, gte, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import type { IItemCounts, IItemListItemRow, IItemListRowPage, ItemTile } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { itemSearchName, itemVariant } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { escapeLike } from "../ItemRepository";
import { MIN_FAMILY_ROW_ITEMS } from "./constants";

type VariantRow = typeof itemVariant.$inferSelect;

export interface ITilePage {
  tile: ItemTile;
  limit: number;
  offset: number;
}

const isActiveItem = eq(itemVariant.isActive, 1);
const isNotMerged = isNull(itemVariant.mergedIntoId);

/** Text contains the query, ignoring case; % and _ are taken literally. */
const contains = (column: AnySQLiteColumn, query: string): SQL =>
  sql`${column} LIKE ${"%" + escapeLike(query) + "%"} ESCAPE '\\' COLLATE NOCASE`;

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
  listItemRows({ tile, limit, offset }: ITilePage): IItemListRowPage {
    const condition = this.conditionFor(tile);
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

  /** Items in the tile: what its family rows and lone item rows hold between them. */
  countTile(tile: ItemTile): number {
    return this.countItems(this.conditionFor(tile));
  }

  /** Every item in the tile with its family; read as one query, so no value is bound per item. */
  familyIdByItemInTile(tile: ItemTile): Map<string, string> {
    const idRows = this.databaseHandle
      .select({ id: itemVariant.id, familyId: itemVariant.familyId })
      .from(itemVariant)
      .where(this.conditionFor(tile))
      .all();
    return new Map(idRows.map((idRow) => [idRow.id, idRow.familyId]));
  }

  /**
   * Ids in the tile whose name, item code or a search name contains the query, by name
   * (spec 001 FR-004 substring search; the index matches words, so "mm" needs this for "12mm").
   */
  findIdsContaining(query: string, tile: ItemTile): string[] {
    const namedBySearchName = this.databaseHandle
      .select({ variantId: itemSearchName.variantId })
      .from(itemSearchName)
      .where(
        and(
          eq(itemSearchName.businessId, this.ctx.businessId),
          contains(itemSearchName.name, query),
        ),
      );
    const matchesText = or(
      contains(itemVariant.displayName, query),
      contains(itemVariant.itemCode, query),
      inArray(itemVariant.id, namedBySearchName),
    );
    return this.databaseHandle
      .select({ id: itemVariant.id })
      .from(itemVariant)
      .where(and(this.conditionFor(tile), matchesText))
      .orderBy(asc(sql`${itemVariant.displayName} COLLATE NOCASE`), asc(itemVariant.id))
      .all()
      .map((idRow) => idRow.id);
  }

  /** The tile's rows for these ids (one page at most), in the order given. */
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
