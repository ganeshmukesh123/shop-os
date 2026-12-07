import { CoreError, type IItem } from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { BarcodeRepository } from "../../repositories/BarcodeRepository";
import { ExceptionRepository } from "../../repositories/ExceptionRepository";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { ItemRepository } from "../../repositories/ItemRepository";

/** Merges can chain; a longer chain than this means bad data, and the lookup stops there. */
const MAX_MERGE_CHAIN = 50;

/** The variant a merged one now lives on, following merged_into_id through every merge. */
export function finalSurvivorOf(families: FamilyRepository, variantId: string, depth = 0): string {
  const mergedIntoId = families.getVariant(variantId)?.mergedIntoId ?? null;
  const hasLinkBeyondLimit = depth >= MAX_MERGE_CHAIN && mergedIntoId !== null;
  if (hasLinkBeyondLimit) {
    throw new CoreError(
      "TOO_DEEP",
      `The barcode's item merge chain exceeds ${MAX_MERGE_CHAIN} links`,
    );
  }
  return mergedIntoId === null ? variantId : finalSurvivorOf(families, mergedIntoId, depth + 1);
}

/**
 * items.lookupBarcode (spec 002 T043 and T047, research D7): the items a scanned code is on, each
 * merged owner replaced by its final survivor. Two or more items log one duplicate_barcode issue
 * per code, not one per scan; the screen then shows a chooser.
 */
export class BarcodeService {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  lookup(rawCode: string): { variants: IItem[] } {
    const code = rawCode.trim();
    if (code === "") return { variants: [] };
    return this.db.transaction((transaction) => ({
      variants: this.findAndReport(transaction, code),
    }));
  }

  private findAndReport(handle: Handle, code: string): IItem[] {
    const families = new FamilyRepository(handle, this.ctx);
    const survivorIds = [
      ...new Set(
        new BarcodeRepository(handle, this.ctx)
          .ownersOf(code)
          .map((variantId) => finalSurvivorOf(families, variantId)),
      ),
    ];
    if (survivorIds.length > 1) {
      new ExceptionRepository(handle, this.ctx).openOnce({
        kind: "duplicate_barcode",
        subjectIds: survivorIds,
        detail: code.slice(0, 200),
      });
    }
    const items = new ItemRepository(handle, this.ctx);
    return survivorIds.flatMap((variantId) => {
      const item = items.get(variantId);
      return item ? [item] : [];
    });
  }
}
