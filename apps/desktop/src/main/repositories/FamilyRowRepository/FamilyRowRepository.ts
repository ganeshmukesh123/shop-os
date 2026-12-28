import { and, asc, eq, gte, inArray, sql, type SQL } from "drizzle-orm";
import type {
  IItemListFamilyRow,
  IItemListPage,
  IItemListRow,
  ItemTile,
  IUnitStock,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import { itemFamily, itemVariant } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { ItemListRepository, toItemListRow } from "../ItemListRepository";
import { MIN_FAMILY_ROW_ITEMS } from "../ItemListRepository/constants";
import { countAxisValues, toFamilyRow, type IFamilyAggregate } from "./familyRowParts";
import { FAMILY_IDS_PER_QUERY } from "./constants";

export interface IFamilyRowsPage {
  tile: ItemTile;
  limit: number;
  offset: number;
}

const itemCount = sql<number>`count(*)`;
/** A family of 2 or more items in the tile is listed by its name, a family of one by its item's. */
const rowName = sql<string>`case when count(*) >= ${MIN_FAMILY_ROW_ITEMS} then ${itemFamily.name} else min(${itemVariant.displayName}) end`;

/**
 * "Families" is the active items of families with 2 or more of them (research D10). Here that is
 * the "All active items" rule kept to groups of 2 or more, which avoids grouping every item again
 * in each query (its timing is research O2).
 */
const groupTileOf = (tile: ItemTile): ItemTile => (tile === "families" ? "allActive" : tile);
const onlyManyItems = (tile: ItemTile): SQL | undefined =>
  tile === "families" ? gte(itemCount, MIN_FAMILY_ROW_ITEMS) : undefined;

/** The By family view (spec 021 research D1): one row per family of 2 or more items in the tile. */
export class FamilyRowRepository {
  private readonly items: ItemListRepository;

  constructor(
    private readonly databaseHandle: Handle,
    ctx: ICtx,
  ) {
    this.items = new ItemListRepository(databaseHandle, ctx);
  }

  /** One page of rows by name; `total` counts rows and `itemTotal` counts the items they hold. */
  listFamilyRows({ tile, limit, offset }: IFamilyRowsPage): IItemListPage {
    const condition = this.items.conditionFor(groupTileOf(tile));
    const groups = this.databaseHandle
      .select({ familyId: itemVariant.familyId, itemCount })
      .from(itemVariant)
      .innerJoin(itemFamily, eq(itemFamily.id, itemVariant.familyId))
      .where(condition)
      .groupBy(itemVariant.familyId)
      .having(onlyManyItems(tile))
      .orderBy(sql`${rowName} COLLATE NOCASE`, asc(itemVariant.familyId))
      .limit(limit)
      .offset(offset)
      .all();
    const familyRows = this.familyRowsFor(
      groups.map((group) => group.familyId),
      tile,
    );
    const loneItems = this.loneItemsOf(
      groups.map((group) => group.familyId),
      condition,
    );
    const rows = groups.flatMap((group): IItemListRow[] => {
      const row = familyRows.get(group.familyId) ?? loneItems.get(group.familyId);
      return row ? [row] : [];
    });
    return { rows, ...this.countGroups(condition, tile) };
  }

  /** The family rows of these families, for those with 2 or more items in the tile. */
  familyRowsFor(familyIds: readonly string[], tile: ItemTile): Map<string, IItemListFamilyRow> {
    const chunkCount = Math.ceil(familyIds.length / FAMILY_IDS_PER_QUERY);
    const chunks = Array.from({ length: chunkCount }, (unusedSlot, chunkIndex) =>
      familyIds.slice(chunkIndex * FAMILY_IDS_PER_QUERY, (chunkIndex + 1) * FAMILY_IDS_PER_QUERY),
    );
    return new Map(chunks.flatMap((chunk) => [...this.familyRowsOfChunk(chunk, tile)]));
  }

  private familyRowsOfChunk(
    familyIds: readonly string[],
    tile: ItemTile,
  ): Map<string, IItemListFamilyRow> {
    const condition = and(
      this.items.conditionFor(groupTileOf(tile)),
      inArray(itemVariant.familyId, [...familyIds]),
    );
    const aggregates = this.aggregatesOf(condition);
    const manyIds = aggregates.map((aggregate) => aggregate.familyId);
    const inMany = and(condition, inArray(itemVariant.familyId, manyIds));
    const valueCounts = countAxisValues(this.axesOf(inMany));
    const unitStocks = this.unitStocksOf(inMany);
    return new Map(
      aggregates.map((aggregate) => [
        aggregate.familyId,
        toFamilyRow(
          aggregate,
          valueCounts.get(aggregate.familyId) ?? new Map(),
          unitStocks.get(aggregate.familyId) ?? [],
        ),
      ]),
    );
  }

  private aggregatesOf(condition: SQL | undefined): IFamilyAggregate[] {
    return this.databaseHandle
      .select({
        familyId: itemVariant.familyId,
        name: itemFamily.name,
        axisKeysJson: itemFamily.axisKeys,
        itemCount,
        minPricePaise: sql<number>`min(${itemVariant.sellingPricePaise})`,
        maxPricePaise: sql<number>`max(${itemVariant.sellingPricePaise})`,
        needsCorrectionCount: sql<number>`sum(case when ${itemVariant.stockMilli} < 0 then 1 else 0 end)`,
      })
      .from(itemVariant)
      .innerJoin(itemFamily, eq(itemFamily.id, itemVariant.familyId))
      .where(condition)
      .groupBy(itemVariant.familyId)
      .having(gte(itemCount, MIN_FAMILY_ROW_ITEMS))
      .all();
  }

  private axesOf(condition: SQL | undefined) {
    return this.databaseHandle
      .select({ familyId: itemVariant.familyId, axesJson: itemVariant.axes })
      .from(itemVariant)
      .where(condition)
      .all();
  }

  /** Stock summed per family and unit: one entry means one unit (research D9). */
  private unitStocksOf(condition: SQL | undefined): Map<string, IUnitStock[]> {
    const stocksByFamily = new Map<string, IUnitStock[]>();
    this.databaseHandle
      .select({
        familyId: itemVariant.familyId,
        unit: itemVariant.baseUom,
        stockMilli: sql<number>`sum(${itemVariant.stockMilli})`,
      })
      .from(itemVariant)
      .where(condition)
      .groupBy(itemVariant.familyId, itemVariant.baseUom)
      .all()
      .forEach(({ familyId, unit, stockMilli }) => {
        stocksByFamily.set(familyId, [
          ...(stocksByFamily.get(familyId) ?? []),
          { unit, stockMilli },
        ]);
      });
    return stocksByFamily;
  }

  /** The item of each family that has exactly one item in the tile. */
  private loneItemsOf(familyIds: readonly string[], condition: SQL | undefined) {
    const hasFamilies = familyIds.length > 0;
    const variantRows = hasFamilies
      ? this.databaseHandle
          .select()
          .from(itemVariant)
          .where(and(condition, inArray(itemVariant.familyId, [...familyIds])))
          .all()
      : [];
    const countByFamily = new Map<string, number>();
    variantRows.forEach((variantRow) => {
      countByFamily.set(variantRow.familyId, (countByFamily.get(variantRow.familyId) ?? 0) + 1);
    });
    return new Map(
      variantRows
        .filter((variantRow) => countByFamily.get(variantRow.familyId) === 1)
        .map((variantRow) => [variantRow.familyId, toItemListRow(variantRow)]),
    );
  }

  private countGroups(condition: SQL | undefined, tile: ItemTile) {
    const groups = this.databaseHandle
      .select({ familyId: itemVariant.familyId, itemCount: sql<number>`count(*)`.as("item_count") })
      .from(itemVariant)
      .where(condition)
      .groupBy(itemVariant.familyId)
      .having(onlyManyItems(tile))
      .as("tile_groups");
    return this.databaseHandle
      .select({
        total: sql<number>`count(*)`,
        itemTotal: sql<number>`coalesce(sum(${groups.itemCount}), 0)`,
      })
      .from(groups)
      .get()!;
  }
}
