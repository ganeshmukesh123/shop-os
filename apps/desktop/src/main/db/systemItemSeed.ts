import { TINTING_ITEM_CODE, TINTING_SYSTEM_KEY } from "@shopos/core";
import type { Handle } from "./connection";
import { newId, nowMs } from "./ids";
import { itemFamily, itemVariant } from "./itemSchema";

/**
 * Hidden, stockless system charge items (spec 020 research D4, D5). A new shop gets them from the
 * first-run seed; migration 0026 inserts the same rows for a shop that already exists.
 */
export const SEEDED_TINTING_ITEM = {
  familyName: "Tinting",
  familyKind: "general",
  itemCode: TINTING_ITEM_CODE,
  displayName: "Tinting",
  baseUom: "pcs",
  allowDecimal: 0,
  sellingPricePaise: 0,
  stockMilli: 0,
  isActive: 1,
  systemKey: TINTING_SYSTEM_KEY,
} as const;

/** Insert the seeded hidden Tinting charge family and variant inside the first-run transaction. */
export function insertSystemItemSeed(
  transaction: Handle,
  shop: { businessId: string; shopId: string },
): void {
  const now = nowMs();
  const stamp = { ...shop, createdAt: now, updatedAt: now };
  const familyId = newId();
  transaction
    .insert(itemFamily)
    .values({
      id: familyId,
      ...stamp,
      name: SEEDED_TINTING_ITEM.familyName,
      kind: SEEDED_TINTING_ITEM.familyKind,
    })
    .run();
  transaction
    .insert(itemVariant)
    .values({
      id: newId(),
      ...stamp,
      familyId,
      itemCode: SEEDED_TINTING_ITEM.itemCode,
      displayName: SEEDED_TINTING_ITEM.displayName,
      baseUom: SEEDED_TINTING_ITEM.baseUom,
      allowDecimal: SEEDED_TINTING_ITEM.allowDecimal,
      sellingPricePaise: SEEDED_TINTING_ITEM.sellingPricePaise,
      stockMilli: SEEDED_TINTING_ITEM.stockMilli,
      isActive: SEEDED_TINTING_ITEM.isActive,
      systemKey: SEEDED_TINTING_ITEM.systemKey,
    })
    .run();
}
