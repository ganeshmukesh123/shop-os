import {
  businessDateOf,
  type IItemSearchRow,
  type ISearchEntry,
  type ISearchResult,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { rebuildItemSalesStats } from "../../repositories/SalesStatRepository";
import { SearchSourceRepository } from "../../repositories/SearchSourceRepository";
import { SettingsRepository } from "../../repositories/SettingsRepository";
import { SearchIndex } from "./SearchIndex";
import { toSearchRows } from "./searchRows";

/**
 * Search over items (spec 002 research D4): an in-memory index built when the app starts and
 * kept up to date after each write that changes what search sees. The writer calls the refresh:
 * refreshVariant after a create, rename, deactivate or reactivate; refreshAfterMerge after a merge
 * or its reversal; refreshSalesCounts after bills change the 90-day counts. The 90-day ranking
 * itself is rebuilt at the first search of each new business date (OD-8).
 */
export class SearchService {
  private readonly index = new SearchIndex();
  private needsRebuild = false;
  private readonly source: SearchSourceRepository;
  private readonly now: () => Date;
  private readonly timeZone: string;
  /** The shop's business date the ranking was last rebuilt for */
  private rankedOn: string;

  constructor(
    private readonly databaseHandle: DB,
    private readonly ctx: ICtx,
    options: { now?: () => Date } = {},
  ) {
    this.now = options.now ?? (() => new Date());
    this.timeZone = new SettingsRepository(databaseHandle, ctx).get().timeZone;
    this.rankedOn = businessDateOf(this.now().getTime(), this.timeZone);
    this.source = new SearchSourceRepository(databaseHandle, ctx);
    this.rebuild();
  }

  /**
   * At the first search after midnight shop time, rebuild item_sales_stat so sales older than
   * 90 days leave the ranking (spec 002 T098, OD-8); the app also rebuilds it at each start.
   */
  private refreshRankingIfNewDay(): void {
    const now = this.now();
    const today = businessDateOf(now.getTime(), this.timeZone);
    if (today === this.rankedOn) return;
    rebuildItemSalesStats(this.databaseHandle, this.ctx, now);
    this.index.setBillCounts(this.source.billCounts());
    this.rankedOn = today;
  }

  search(query: string): ISearchResult[] {
    this.prepareToQuery();
    return this.index.query(query);
  }

  /** Every matching variant, best first, families not folded (spec 021 Items list). */
  searchVariants(query: string): ISearchResult[] {
    this.prepareToQuery();
    return this.index.queryVariants(query);
  }

  private prepareToQuery(): void {
    if (this.needsRebuild) {
      this.rebuild();
    }
    this.refreshRankingIfNewDay();
  }

  /** items.search: the best `limit` results as rows the bill screen can show (T038). */
  searchRows(query: string, limit: number): { results: IItemSearchRow[] } {
    const ranked = this.search(query).slice(0, limit);
    return { results: toSearchRows(this.databaseHandle, this.ctx, ranked) };
  }

  /** Re-read the variant's family: its variant count, names and codes may all have changed. */
  refreshVariant(variantId: string): void {
    this.refreshFamiliesOf([variantId]);
  }

  /** Both families change: the merged variant leaves the index and its codes go to the survivor. */
  refreshAfterMerge(survivorId: string, mergedId: string): void {
    this.refreshFamiliesOf([survivorId, mergedId]);
  }

  markForRebuild(): void {
    this.needsRebuild = true;
  }

  /** Read every entry again, as at start: after an import adds many families at once (T076). */
  refreshAll(): void {
    this.index.replaceAll(this.source.entries(), this.source.billCounts());
  }

  refreshSalesCounts(): void {
    this.index.setBillCounts(this.source.billCounts());
  }

  /** The entries as read from the database, for tests and diagnostics. */
  entries(): ISearchEntry[] {
    return this.index.entries();
  }

  get size(): number {
    return this.index.size;
  }

  private rebuild(): void {
    this.index.replaceAll(this.source.entries(), this.source.billCounts());
    this.needsRebuild = false;
  }

  private refreshFamiliesOf(variantIds: readonly string[]): void {
    const familyIds = [
      ...new Set(
        variantIds
          .map((variantId) => this.source.familyOf(variantId))
          .filter((familyId): familyId is string => familyId !== null),
      ),
    ];
    this.index.replaceFamilies(familyIds, this.source.entries(familyIds));
  }
}
