import { CoreError } from "@shopos/core";
import type { FamilyRepository } from "../../repositories/FamilyRepository";

/**
 * A merged-away item stays inactive (research D6): its stock and codes are with the survivor, so
 * only reversing the merge brings it back. Refuses a change to active with MERGED; deactivating,
 * other edits and items that were never merged pass.
 */
export function refuseMergedReactivation(
  families: FamilyRepository,
  change: { variantId: string; isActive: boolean | undefined },
): void {
  const mergedIntoId = families.getVariant(change.variantId)?.mergedIntoId ?? null;
  const isRefused = change.isActive === true && mergedIntoId !== null;
  if (isRefused) {
    throw new CoreError("MERGED", "This item was merged into another; reverse the merge instead");
  }
}
