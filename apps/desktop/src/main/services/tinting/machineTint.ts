import {
  CoreError,
  TINTING_SYSTEM_KEY,
  normaliseShadeCode,
  normaliseShadeName,
  type IAddedTintShade,
  type IMachineLastPrice,
  type TintMachineLastPriceInput,
  type TintShadesAddInput,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { ItemRepository, findVariantIdBySystemKey } from "../../repositories/ItemRepository";
import { MachineTintRepository, TintRepository } from "../../repositories/TintRepository";

function toAddedShade(
  brand: { id: string; name: string },
  shade: { id: string; shadeCode: string; shadeName: string },
): IAddedTintShade {
  return {
    id: shade.id,
    brandId: brand.id,
    brandName: brand.name,
    code: shade.shadeCode,
    name: shade.shadeName,
  };
}

/** Add a counter/library shade; refuse same-brand duplicates with SHADE_EXISTS (spec 020 US3). */
export function addLibraryShade(
  db: DB,
  ctx: ICtx,
  input: TintShadesAddInput,
): { shade: IAddedTintShade } {
  const code = normaliseShadeCode(input.code);
  const name = normaliseShadeName(input.name, code);
  return db.transaction((transaction) => {
    const brand = new MachineTintRepository(transaction, ctx).findBrandById(input.brandId);
    const isMissingBrand = brand === null;
    if (isMissingBrand) {
      throw new CoreError("NOT_FOUND", "Brand not found");
    }
    const tints = new TintRepository(transaction, ctx);
    const existing = tints.findLibraryShade(brand.id, code);
    const alreadyExists = existing !== null;
    if (alreadyExists) {
      throw new CoreError("SHADE_EXISTS", "This shade already exists", {
        shade: toAddedShade(brand, existing),
      });
    }
    const created = tints.insertShade({
      shadeCode: code,
      shadeName: name,
      brandId: brand.id,
      shadeCard: null,
      source: "library",
      customerLabel: null,
      siteLabel: null,
    });
    return { shade: toAddedShade(brand, created) };
  });
}

/** Latest posted machine-tint amount for a shade + base variant pair (spec 020 US4). */
export function getLastMachinePrice(
  db: DB,
  ctx: ICtx,
  input: TintMachineLastPriceInput,
): IMachineLastPrice | null {
  const isMissingShade = new TintRepository(db, ctx).getShade(input.shadeId) === null;
  if (isMissingShade) {
    throw new CoreError("NOT_FOUND", "Shade not found");
  }
  const isSystemTinting = input.baseVariantId === TINTING_SYSTEM_KEY;
  const baseVariantId = isSystemTinting
    ? findVariantIdBySystemKey(db, ctx, TINTING_SYSTEM_KEY)
    : input.baseVariantId;
  const isMissingVariant =
    baseVariantId === null || new ItemRepository(db, ctx).get(baseVariantId) === null;
  if (isMissingVariant) {
    throw new CoreError("NOT_FOUND", "Base paint can not found");
  }
  return new MachineTintRepository(db, ctx).findLastMachinePrice(input.shadeId, baseVariantId);
}
