import { and, eq } from "drizzle-orm";
import type { Handle } from "../../db/connection";
import { itemVariant } from "../../db/itemSchema";
import type { ICtx } from "../../db/seed";

/** Look up a hidden system charge variant's id by its system_key (e.g. 'tinting'). */
export function findVariantIdBySystemKey(
  databaseHandle: Handle,
  ctx: ICtx,
  systemKey: string,
): string | null {
  const row = databaseHandle
    .select({ id: itemVariant.id })
    .from(itemVariant)
    .where(and(eq(itemVariant.businessId, ctx.businessId), eq(itemVariant.systemKey, systemKey)))
    .get();
  return row?.id ?? null;
}

/** Read a variant's system_key (null for normal stocked items). */
export function getVariantSystemKey(databaseHandle: Handle, variantId: string): string | null {
  const row = databaseHandle
    .select({ systemKey: itemVariant.systemKey })
    .from(itemVariant)
    .where(eq(itemVariant.id, variantId))
    .get();
  return row?.systemKey ?? null;
}
