import { and, eq, isNull, or, sql } from "drizzle-orm";
import type { IDuplicateCandidate } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { itemFamily, itemVariant } from "../../db/itemSchema";
import type { ICtx } from "../../db/seed";

/** Research D5: the check reads at most a few hundred rows. */
export const MAX_DUPLICATE_CANDIDATES = 300;
/** Words shorter than this ("1", "in") match too much to narrow the candidates. */
const MIN_WORD_LENGTH = 3;
const MAX_WORDS = 4;

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (special) => `\\${special}`);

function namePatterns(name: string): string[] {
  const prefix = name.trim().toLowerCase();
  const isEmpty = prefix.length === 0;
  if (isEmpty) {
    return [];
  }
  const words = prefix
    .split(/\s+/)
    .filter((word) => word.length >= MIN_WORD_LENGTH)
    .slice(0, MAX_WORDS);
  const hasLongWords = words.length > 0;
  return hasLongWords ? words.map((word) => `%${escapeLike(word)}%`) : [`${escapeLike(prefix)}%`];
}

/**
 * Active, unmerged variants that might be the draft (spec 002 T047, research D5): the same brand,
 * a display name containing one of the draft's longer words, or a prefix match for short names.
 * The pure rule then decides.
 */
export class DuplicateCandidateRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  candidatesFor(name: string, brandId: string | null): IDuplicateCandidate[] {
    const matches = [
      ...namePatterns(name).map(
        (pattern) => sql`lower(${itemVariant.displayName}) LIKE ${pattern} ESCAPE '\\'`,
      ),
      ...(brandId ? [eq(itemFamily.brandId, brandId)] : []),
    ];
    const hasNoMatches = matches.length === 0;
    if (hasNoMatches) {
      return [];
    }
    return this.databaseHandle
      .select({
        variantId: itemVariant.id,
        displayName: itemVariant.displayName,
        brandId: itemFamily.brandId,
        categoryId: itemFamily.categoryId,
        axisSignature: itemVariant.axisSignature,
      })
      .from(itemVariant)
      .innerJoin(itemFamily, eq(itemFamily.id, itemVariant.familyId))
      .where(
        and(
          eq(itemVariant.shopId, this.ctx.shopId),
          eq(itemVariant.isActive, 1),
          isNull(itemVariant.mergedIntoId),
          isNull(itemVariant.systemKey),
          or(...matches),
        ),
      )
      .limit(MAX_DUPLICATE_CANDIDATES)
      .all();
  }
}
