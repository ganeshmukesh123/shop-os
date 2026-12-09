import { editDistanceWithin } from "./editDistance";
import type { IPreparedSearchEntry } from "./rankSearchMatches";

/**
 * How well one search entry matches the typed words, as a tier number (0 is best; research D4).
 * The ranking and family folding that use it are in rankSearchMatches.ts.
 */
export const CODE_TIER = 0;
const WHOLE_WORD_TIER = 1;
const PREFIX_TIER = 2;
const FUZZY_TIER = 3;

const SHORTEST_FUZZY_WORD = 4;
const LONG_WORD = 8;

/** The typed text split into words, each with an empty verdict cache. */
export const toQueryWords = (queryText: string): IQueryWords => {
  const words = queryText.split(" ");
  return { words, verdicts: words.map(() => new Map()) };
};

/** How many typos a query word may have: none under 4 letters, 1 for 4 to 7, 2 for 8 or more. */
function typoLimit(word: string): number {
  const length = Array.from(word).length;
  if (length >= LONG_WORD) return 2;
  return length >= SHORTEST_FUZZY_WORD ? 1 : 0;
}

/** How one query word matches one name word: whole, prefix, within its typo limit, or not. */
function singleWordTier(queryWord: string, nameWord: string): number | null {
  if (nameWord === queryWord) return WHOLE_WORD_TIER;
  if (nameWord.startsWith(queryWord)) return PREFIX_TIER;
  const limit = typoLimit(queryWord);
  const isFuzzy = limit > 0 && editDistanceWithin(queryWord, nameWord, limit) !== null;
  return isFuzzy ? FUZZY_TIER : null;
}

/**
 * The query's words, each with a cache of its verdict per distinct name word. A shop's names
 * repeat the same few thousand words, so each edit distance is computed once per query, not once
 * per name (spec 002 T025: 50,000 variants inside the 0.2 s budget).
 */
export interface IQueryWords {
  words: string[];
  verdicts: Map<string, number | null>[];
}

function cachedTier(query: IQueryWords, wordIndex: number, nameWord: string): number | null {
  const verdicts = query.verdicts[wordIndex]!;
  const known = verdicts.get(nameWord);
  if (known !== undefined) return known;
  const verdict = singleWordTier(query.words[wordIndex]!, nameWord);
  verdicts.set(nameWord, verdict);
  return verdict;
}

/** How one query word matches the words of one name (its best name word), or null if it does not. */
function wordTier(query: IQueryWords, wordIndex: number, nameWords: string[]): number | null {
  let best: number | null = null;
  for (const nameWord of nameWords) {
    const tier = cachedTier(query, wordIndex, nameWord);
    best = tier !== null && (best === null || tier < best) ? tier : best;
    if (best === WHOLE_WORD_TIER) return best;
  }
  return best;
}

/** A name matches when every query word does; it ranks as its weakest word. */
function nameTier(query: IQueryWords, nameWords: string[]): number | null {
  let weakest = WHOLE_WORD_TIER;
  for (let wordIndex = 0; wordIndex < query.words.length; wordIndex += 1) {
    const tier = wordTier(query, wordIndex, nameWords);
    if (tier === null) return null;
    weakest = Math.max(weakest, tier);
  }
  return weakest;
}

/** How well one entry matches: its code exactly, else its best name, or null. */
export function entryTier(
  entry: IPreparedSearchEntry,
  queryText: string,
  query: IQueryWords,
): number | null {
  if (entry.codes.includes(queryText)) return CODE_TIER;
  let best: number | null = null;
  for (const nameWords of entry.nameWords) {
    const tier = nameTier(query, nameWords);
    best = tier !== null && (best === null || tier < best) ? tier : best;
  }
  return best;
}
