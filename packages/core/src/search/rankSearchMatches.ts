import { normaliseSearchText } from "./normaliseSearchText";
import { CODE_TIER, entryTier, toQueryWords } from "./searchMatchTier";

/** The ways a match can rank, best first (research D4). */
export const SEARCH_TIERS = ["code", "whole_word", "prefix", "fuzzy"] as const;
export type SearchTier = (typeof SEARCH_TIERS)[number];

/** One variant as the search sees it. */
export interface ISearchEntry {
  variantId: string;
  familyId: string;
  /** How many variants the family has. A family with more than one shows as one row. */
  familyVariantCount: number;
  /** Variant name, family name and search names, as typed. */
  names: string[];
  /** Item code and barcodes: matched whole, never by part. */
  codes: string[];
}

/** A search entry with its names and codes already normalised: what the index keeps (T024). */
export interface IPreparedSearchEntry {
  variantId: string;
  familyId: string;
  familyVariantCount: number;
  /** Each name as its normalised words */
  nameWords: string[][];
  /** Each code normalised, matched whole */
  codes: string[];
}

/** Normalise an entry once, so a search does not normalise every name on every key press. */
export function prepareSearchEntry(entry: ISearchEntry): IPreparedSearchEntry {
  return {
    variantId: entry.variantId,
    familyId: entry.familyId,
    familyVariantCount: entry.familyVariantCount,
    nameWords: entry.names.map((name) => normaliseSearchText(name).split(" ")),
    codes: entry.codes.map(normaliseSearchText),
  };
}

export interface ISearchResult {
  kind: "variant" | "family";
  /** The variant id for a variant row, the family id for a family row. */
  id: string;
  tier: SearchTier;
  billCount90d: number;
}

interface IMatch {
  entry: IPreparedSearchEntry;
  tier: number;
  order: number;
  billCount: number;
}

interface IRow {
  kind: "variant" | "family";
  id: string;
  tier: number;
  billCount: number;
  order: number;
}

const variantRow = (match: IMatch): IRow => ({
  kind: "variant",
  id: match.entry.variantId,
  tier: match.tier,
  billCount: match.billCount,
  order: match.order,
});

function addToFamilyRow(familyRows: Map<string, IRow>, rows: IRow[], match: IMatch): void {
  const familyRow = familyRows.get(match.entry.familyId);
  if (familyRow) {
    familyRow.tier = Math.min(familyRow.tier, match.tier);
    familyRow.billCount += match.billCount;
    return;
  }
  const newRow: IRow = { ...variantRow(match), kind: "family", id: match.entry.familyId };
  familyRows.set(match.entry.familyId, newRow);
  rows.push(newRow);
}

/**
 * A family with more than one variant is one row, ranked by its best variant and the bills of all
 * its matching variants. The exception is a scanned code: it names one variant, so that variant's
 * row is kept and the family row is left out.
 */
function collapseFamilies(matches: IMatch[]): IRow[] {
  const rows: IRow[] = [];
  const familyRows = new Map<string, IRow>();
  const scannedFamilies = new Set(
    matches
      .filter((match) => match.tier === CODE_TIER && match.entry.familyVariantCount > 1)
      .map((match) => match.entry.familyId),
  );
  for (const match of matches) {
    const { entry } = match;
    const isOneVariantFamily = entry.familyVariantCount <= 1;
    const isScannedFamily = scannedFamilies.has(entry.familyId);
    if (isOneVariantFamily || (isScannedFamily && match.tier === CODE_TIER)) {
      rows.push(variantRow(match));
    } else if (!isScannedFamily) {
      addToFamilyRow(familyRows, rows, match);
    }
  }
  return rows;
}

const byBestTierThenBusiest = (first: IRow, second: IRow): number =>
  first.tier - second.tier || second.billCount - first.billCount || first.order - second.order;

/**
 * Rank the matches for what the cashier typed: exact code, then whole word, then prefix, then fuzzy
 * (research D4). Within a tier, more bills in the last 90 days comes first, then the list order.
 */
export function rankSearchMatches(
  query: string,
  entries: readonly ISearchEntry[],
  billCountByVariantId: ReadonlyMap<string, number>,
): ISearchResult[] {
  return rankPreparedMatches(query, entries.map(prepareSearchEntry), billCountByVariantId);
}

/** rankSearchMatches over entries the index has already prepared (prepareSearchEntry). */
export function rankPreparedMatches(
  query: string,
  entries: readonly IPreparedSearchEntry[],
  billCountByVariantId: ReadonlyMap<string, number>,
): ISearchResult[] {
  return toResults(collapseFamilies(findMatches(query, entries, billCountByVariantId)));
}

/**
 * The same ranking with every matching variant as its own row, families never collapsed: the
 * Items list shows exactly the items that matched (spec 021 research D2).
 */
export function rankPreparedVariantMatches(
  query: string,
  entries: readonly IPreparedSearchEntry[],
  billCountByVariantId: ReadonlyMap<string, number>,
): ISearchResult[] {
  return toResults(findMatches(query, entries, billCountByVariantId).map(variantRow));
}

function findMatches(
  query: string,
  entries: readonly IPreparedSearchEntry[],
  billCountByVariantId: ReadonlyMap<string, number>,
): IMatch[] {
  const queryText = normaliseSearchText(query);
  if (queryText === "") return [];
  const queryWords = toQueryWords(queryText);
  return entries.flatMap((entry, order): IMatch[] => {
    const tier = entryTier(entry, queryText, queryWords);
    const billCount = billCountByVariantId.get(entry.variantId) ?? 0;
    return tier === null ? [] : [{ entry, tier, order, billCount }];
  });
}

const toResults = (rows: IRow[]): ISearchResult[] =>
  rows.sort(byBestTierThenBusiest).map((row) => ({
    kind: row.kind,
    id: row.id,
    tier: SEARCH_TIERS[row.tier]!,
    billCount90d: row.billCount,
  }));
