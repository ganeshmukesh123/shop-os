/**
 * Compares existing document sequence numbers against `lastSeq` and returns sorted missing sequence
 * numbers (spec 003 D16, T012). Example: existing `[1, 2, 4]`, `lastSeq = 4` -> `[3]`.
 */
export function findSeriesGaps(existingSeqs: readonly number[], lastSeq: number): number[] {
  if (!Number.isInteger(lastSeq) || lastSeq <= 0) return [];
  const present = new Set(existingSeqs);
  const missing: number[] = [];
  for (let seq = 1; seq <= lastSeq; seq += 1) {
    if (!present.has(seq)) missing.push(seq);
  }
  return missing;
}
