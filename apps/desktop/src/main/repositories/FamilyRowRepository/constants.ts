/**
 * Family ids per query when reading family rows: SQLite binds at most 32,766 values in one query,
 * and a search can match items of tens of thousands of families (review of #313).
 */
export const FAMILY_IDS_PER_QUERY = 1_000;
