import { and, asc, eq, or, sql } from "drizzle-orm";
import { canonicalShadeCode, type ITintShade } from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { tintShade } from "../../db/tintSchema";

const SHADE_SEARCH_LIMIT = 50;

/** Find a brand's library shade by canonical code, matching legacy unnormalized rows too (OD-6). */
export function findCanonicalLibraryShade(
  databaseHandle: Handle,
  ctx: ICtx,
  brandId: string,
  shadeCode: string,
): ITintShade | null {
  const canonicalTarget = canonicalShadeCode(shadeCode);
  const baseFilter = and(
    eq(tintShade.shopId, ctx.shopId),
    eq(tintShade.source, "library"),
    eq(tintShade.brandId, brandId),
  );
  const exactMatch = databaseHandle
    .select()
    .from(tintShade)
    .where(and(baseFilter, eq(tintShade.shadeCode, canonicalTarget)))
    .get();
  if (exactMatch) {
    return exactMatch as ITintShade;
  }
  const brandShades = databaseHandle
    .select()
    .from(tintShade)
    .where(baseFilter)
    .orderBy(asc(tintShade.createdAt), asc(tintShade.id))
    .all();
  const canonicalMatch = brandShades.find(
    (candidate) => canonicalShadeCode(candidate.shadeCode) === canonicalTarget,
  );
  return (canonicalMatch as ITintShade | undefined) ?? null;
}

/** Shades whose name or code contains the query, ignoring case, by name. */
export function searchShopShades(
  databaseHandle: Handle,
  ctx: ICtx,
  query: string,
  brandId?: string,
): ITintShade[] {
  const pattern = `%${query.toLowerCase().replace(/[\\%_]/g, (special) => `\\${special}`)}%`;
  return databaseHandle
    .select()
    .from(tintShade)
    .where(
      and(
        eq(tintShade.shopId, ctx.shopId),
        or(
          sql`lower(${tintShade.shadeName}) LIKE ${pattern} ESCAPE '\\'`,
          sql`lower(${tintShade.shadeCode}) LIKE ${pattern} ESCAPE '\\'`,
        ),
        ...(brandId ? [eq(tintShade.brandId, brandId)] : []),
      ),
    )
    .orderBy(asc(tintShade.shadeName))
    .limit(SHADE_SEARCH_LIMIT)
    .all() as ITintShade[];
}
