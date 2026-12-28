import { CoreError } from "../errors";
import type {
  IFamilyEditDetails,
  IFamilyEditDiff,
  IFamilyEditDraft,
  IFamilyEditItem,
  IFamilyEditState,
  IFamilyEditSummary,
  UnitLockReason,
} from "./familyEditTypes";

export type * from "./familyEditTypes";

const DETAIL_KEYS = ["categoryId", "brandId"] as const;

const isSameSpec = (saved: Record<string, string>, draft: Record<string, string>): boolean => {
  const savedKeys = Object.keys(saved);
  const hasSameKeys = savedKeys.length === Object.keys(draft).length;
  return hasSameKeys && savedKeys.every((key) => saved[key] === draft[key]);
};

/** The family details that differ from the saved ones: a rename only gives { name }. */
function changedDetails(
  saved: IFamilyEditDetails,
  draft: IFamilyEditDetails,
): Partial<IFamilyEditDetails> {
  const changedKeys = DETAIL_KEYS.filter((key) => saved[key] !== draft[key]);
  const changes: Partial<IFamilyEditDetails> = Object.fromEntries(
    changedKeys.map((key) => [key, draft[key]]),
  );
  const draftName = draft.name.trim();
  const withName = saved.name.trim() !== draftName ? { ...changes, name: draftName } : changes;
  const isSpecChanged = isSameSpec(saved.spec, draft.spec) === false;
  return isSpecChanged ? { ...withName, spec: draft.spec } : withName;
}

/** Each draft item beside its saved self; unknown or repeated items are refused. */
function pairItems(saved: readonly IFamilyEditItem[], draft: readonly IFamilyEditItem[]) {
  const savedById = new Map(saved.map((item) => [item.variantId, item]));
  const seenIds = new Set<string>();
  return draft.map((draftItem) => {
    if (seenIds.has(draftItem.variantId)) {
      throw new CoreError("INVALID_FIELD", "Each item can be listed once", {
        rowKey: draftItem.variantId,
        field: "variantId",
      });
    }
    seenIds.add(draftItem.variantId);
    const savedItem = savedById.get(draftItem.variantId);
    if (savedItem === undefined) {
      throw new CoreError("NOT_FOUND", "That item is not in this family", {
        rowKey: draftItem.variantId,
        field: "variantId",
      });
    }
    return { savedItem, draftItem };
  });
}

/**
 * What Save would change in a family (spec 021 research D4): changed details, prices with their
 * old value, items deactivated or reactivated, HSN codes, and new items. A value typed back to
 * what was saved is no change, so an untouched form gives an empty diff.
 */
export function diffFamilyEdit(saved: IFamilyEditState, draft: IFamilyEditDraft): IFamilyEditDiff {
  const pairs = pairItems(saved.items, draft.items);
  const familyChanges = changedDetails(saved.family, draft.family);
  const idsWhere = (isChanged: (pair: (typeof pairs)[number]) => boolean) =>
    pairs.filter(isChanged).map((pair) => pair.draftItem.variantId);
  return {
    familyChanged: Object.keys(familyChanges).length > 0,
    familyChanges,
    priceChanges: pairs
      .filter(({ savedItem, draftItem }) => savedItem.pricePaise !== draftItem.pricePaise)
      .map(({ savedItem, draftItem }) => ({
        variantId: draftItem.variantId,
        wasPaise: savedItem.pricePaise,
        nowPaise: draftItem.pricePaise,
      })),
    deactivated: idsWhere(
      ({ savedItem, draftItem }) => savedItem.isActive && draftItem.isActive === false,
    ),
    reactivated: idsWhere(
      ({ savedItem, draftItem }) => savedItem.isActive === false && draftItem.isActive,
    ),
    hsnChanges: pairs
      .filter(({ savedItem, draftItem }) => savedItem.hsnCode !== draftItem.hsnCode)
      .map(({ draftItem }) => ({ variantId: draftItem.variantId, hsnCode: draftItem.hsnCode })),
    newItems: draft.newItems,
  };
}

/** The counts for the form's footer; the words are the screen's (uiText). */
export function describeEditSummary(diff: IFamilyEditDiff): IFamilyEditSummary {
  const otherChanges = (diff.familyChanged ? 1 : 0) + diff.hsnChanges.length;
  const counts = {
    pricesChanged: diff.priceChanges.length,
    deactivated: diff.deactivated.length,
    reactivated: diff.reactivated.length,
    newItems: diff.newItems.length,
    otherChanges,
  };
  const hasChanges = Object.values(counts).some((count) => count > 0);
  return { hasChanges, ...counts };
}

/** Kind and unit never change in Edit family; this says why (research D5). */
export function unitLockReason(usage: { hasStock: boolean; hasBills: boolean }): UnitLockReason {
  const isInUse = usage.hasStock || usage.hasBills;
  return isInUse ? "stockAndBills" : "setAtCreation";
}
