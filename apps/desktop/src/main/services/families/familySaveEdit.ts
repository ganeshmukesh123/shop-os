import {
  CoreError,
  describeEditSummary,
  diffFamilyEdit,
  type ParsedFamiliesSaveEditInput,
  type IFamily,
  type IFamilyEditDiff,
  type IFamilyEditDraft,
  type IFamilyEditState,
  type IVariant,
  type NewVariantInput,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { FamilyRepository } from "../../repositories/FamilyRepository";
import { insertVariants } from "./familyWrites";
import { checkNewItems, checkReactivations } from "./saveEditChecks";

const savedState = (family: IFamily, variants: readonly IVariant[]): IFamilyEditState => ({
  family: {
    name: family.name,
    categoryId: family.categoryId,
    brandId: family.brandId,
    spec: family.spec,
  },
  items: variants.map((variant) => ({
    variantId: variant.id,
    pricePaise: variant.sellingPricePaise,
    hsnCode: variant.hsnCode,
    isActive: variant.isActive,
  })),
});

/** The saved state with the input laid over it; a part the input leaves out stays as saved. */
function draftFrom(saved: IFamilyEditState, input: ParsedFamiliesSaveEditInput): IFamilyEditDraft {
  const definedDetails = Object.fromEntries(
    Object.entries(input.family).filter(([, value]) => value !== undefined),
  );
  const changeById = new Map(input.itemChanges.map((change) => [change.variantId, change]));
  const savedIds = new Set(saved.items.map((item) => item.variantId));
  const foreignItems = input.itemChanges
    .filter((change) => savedIds.has(change.variantId) === false)
    .map((change) => ({
      variantId: change.variantId,
      pricePaise: 0,
      hsnCode: null,
      isActive: true,
    }));
  const items = saved.items.map((item) => {
    const change = changeById.get(item.variantId);
    return {
      variantId: item.variantId,
      pricePaise: change?.pricePaise ?? item.pricePaise,
      hsnCode: change?.hsnCode === undefined ? item.hsnCode : change.hsnCode,
      isActive: change?.isActive ?? item.isActive,
    };
  });
  return {
    family: { ...saved.family, ...definedDetails },
    items: [...items, ...foreignItems],
    newItems: input.newItems,
  };
}

/** Picks the live variant new items inherit unit/paint fields from; refuses empty or mixed-unit families. */
function selectTemplate(variants: readonly IVariant[]): IVariant {
  const live = variants.filter((variant) => variant.mergedIntoId === null);
  const pool = live.length > 0 ? live : variants;
  const first = pool[0];
  if (first === undefined) {
    throw new CoreError("INVALID_FIELD", "Cannot add items to a family with no existing items", {
      field: "newItems",
    });
  }
  const hasMixedUnits = live.some(
    (variant) => variant.baseUom !== first.baseUom || variant.allowDecimal !== first.allowDecimal,
  );
  if (hasMixedUnits) {
    throw new CoreError(
      "INVALID_FIELD",
      "This family has mixed units; add items with their own unit instead",
      { field: "newItems" },
    );
  }
  return first;
}

/** A new item takes the unit and family-level paint fields from the template, keeping its own declared qty. */
const toNewVariant = (
  template: IVariant,
  newItem: ParsedFamiliesSaveEditInput["newItems"][number],
): NewVariantInput => ({
  axes: newItem.axes,
  baseUom: template.baseUom,
  allowDecimal: template.allowDecimal,
  petroleumClass: template.petroleumClass,
  declaredQtyMilli: newItem.declaredQtyMilli ?? template.declaredQtyMilli,
  declaredUom: newItem.declaredUom ?? template.declaredUom,
  tradeLabel: template.tradeLabel,
  sealedPackOnly: template.sealedPackOnly,
  warrantyMonths: template.warrantyMonths,
  isSerialTracked: template.isSerialTracked,
  sellingPricePaise: newItem.pricePaise,
  openingQtyMilli: newItem.openingQtyMilli ?? 0,
  hsnCode: newItem.hsnCode === undefined ? template.hsnCode : newItem.hsnCode,
});

interface IEditPlan {
  family: IFamily;
  diff: IFamilyEditDiff;
  template: IVariant | null;
}

function writeDiff(handle: Handle, ctx: ICtx, { family, diff, template }: IEditPlan): void {
  const families = new FamilyRepository(handle, ctx);
  if (diff.familyChanged) {
    families.updateFamily(family.id, diff.familyChanges);
  }
  diff.priceChanges.forEach((change) =>
    families.updateVariant(change.variantId, { sellingPricePaise: change.nowPaise }),
  );
  diff.hsnChanges.forEach((change) =>
    families.updateVariant(change.variantId, { hsnCode: change.hsnCode }),
  );
  diff.deactivated.forEach((variantId) => families.setVariantActive(variantId, false));
  diff.reactivated.forEach((variantId) => families.setVariantActive(variantId, true));
  if (template !== null && diff.newItems.length > 0) {
    const updatedFamily = families.getFamily(family.id)!;
    insertVariants(
      handle,
      ctx,
      updatedFamily,
      diff.newItems.map((newItem) => toNewVariant(template, newItem)),
    );
  }
}

/**
 * families.saveEdit inside the caller's transaction (spec 021 research D4). Every check runs
 * before the first write; any refusal throws, so the transaction saves nothing.
 */
export function saveFamilyEdit(
  handle: Handle,
  ctx: ICtx,
  input: ParsedFamiliesSaveEditInput,
  assertFreeName: (name: string) => void,
): boolean {
  const families = new FamilyRepository(handle, ctx);
  const family = families.getFamily(input.familyId);
  if (family === null) {
    throw new CoreError("NOT_FOUND", "That family is not here any more");
  }
  const variants = families.listVariants(family.id);
  const saved = savedState(family, variants);
  const diff = diffFamilyEdit(saved, draftFrom(saved, input));
  const newName = diff.familyChanges.name;
  if (newName !== undefined) {
    assertFreeName(newName);
  }
  checkReactivations(variants, diff.reactivated);
  const template = diff.newItems.length > 0 ? selectTemplate(variants) : null;
  if (template !== null) {
    checkNewItems(family, variants, diff.newItems, template.allowDecimal);
  }
  writeDiff(handle, ctx, { family, diff, template });
  return describeEditSummary(diff).hasChanges;
}

/** Refreshes the search index after a family write, marking for rebuild if refresh fails. */
export function refreshFamilySearch(
  search: { refreshVariant: (id: string) => void; markForRebuild?: () => void } | undefined,
  families: FamilyRepository,
  familyId: string,
): void {
  const [firstVariant] = families.listVariants(familyId);
  if (!firstVariant) return;
  try {
    search?.refreshVariant(firstVariant.id);
  } catch {
    search?.markForRebuild?.();
    console.warn("Search index refresh failed after saving a family; the next search rebuilds it.");
  }
}
