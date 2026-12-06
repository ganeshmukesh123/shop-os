import type { ISearchResult } from "@shopos/core";

/**
 * The search index's matches as variant ids in its rank order: a variant as itself, a family as all
 * its variants (spec 021 research D2). An id met twice keeps its first place.
 */
export function rankedVariantIds(
  results: readonly ISearchResult[],
  variantIdsByFamily: ReadonlyMap<string, readonly string[]>,
): string[] {
  const rankedIds = results.flatMap((result) =>
    result.kind === "variant" ? [result.id] : [...(variantIdsByFamily.get(result.id) ?? [])],
  );
  return [...new Set(rankedIds)];
}
