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

/** The family and its items as saved, in the form's terms. */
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

/** A new item takes the unit and paint fields of the family's first item, as Add variants does. */
const toNewVariant = (
  template: IVariant,
  newItem: ParsedFamiliesSaveEditInput["newItems"][number],
): NewVariantInput => ({
  axes: newItem.axes,
  baseUom: template.baseUom,
  allowDecimal: template.allowDecimal,
  petroleumClass: template.petroleumClass,
  declaredQtyMilli: template.declaredQtyMilli,
  declaredUom: template.declaredUom,
  tradeLabel: template.tradeLabel,
  sealedPackOnly: template.sealedPackOnly,
  warrantyMonths: template.warrantyMonths,
  isSerialTracked: template.isSerialTracked,
  sellingPricePaise: newItem.pricePaise,
  openingQtyMilli: newItem.openingQtyMilli ?? 0,
  hsnCode: newItem.hsnCode ?? template.hsnCode,
});

/** Writes the diff in the order of research D4: family, items, then new items with opening stock. */
/** The family as read, what changes in it, and the item new items copy their unit from. */
interface IEditPlan {
  family: IFamily;
  diff: IFamilyEditDiff;
  template: IVariant;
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
  const hasNewItems = diff.newItems.length > 0;
  if (hasNewItems) {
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
 * before the first write; any refusal throws, so the transaction saves nothing. Returns whether
 * anything changed.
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
  const diff = diffFamilyEdit(
    savedState(family, variants),
    draftFrom(savedState(family, variants), input),
  );
  const newName = diff.familyChanges.name;
  if (newName !== undefined) {
    assertFreeName(newName);
  }
  checkReactivations(variants, diff.reactivated);
  checkNewItems(variants, diff.newItems, variants[0]!.allowDecimal);
  writeDiff(handle, ctx, { family, diff, template: variants[0]! });
  return describeEditSummary(diff).hasChanges;
}
