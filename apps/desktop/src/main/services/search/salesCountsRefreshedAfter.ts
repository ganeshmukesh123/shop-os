import type { SearchService } from "./SearchService";

/**
 * After a bill is saved or cancelled, the bill search re-reads the 90-day sales (spec 002 T048).
 * The bill has already committed, so a failed refresh must not turn the reply into an error (PRD
 * NFR-005, FR-BIL-015): search is marked to rebuild on its next query instead.
 */
export function salesCountsRefreshedAfter<TResult>(
  search: SearchService,
  result: TResult,
): TResult {
  try {
    search.refreshSalesCounts();
  } catch {
    search.markForRebuild();
  }
  return result;
}
