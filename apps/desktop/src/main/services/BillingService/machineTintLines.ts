import {
  CoreError,
  TINTING_SYSTEM_KEY,
  assertExclusiveTintChoice,
  assertMachineTintForVariant,
  validateMachineAmount,
  type BillLineInput,
} from "@shopos/core";
import type { Handle } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import { findVariantIdBySystemKey } from "../../repositories/ItemRepository";
import { MachineTintRepository } from "../../repositories/TintRepository";

export interface IMachineTintColumns {
  tintShadeId: string;
  tintShadeBrand: string;
  tintShadeCode: string;
  tintShadeName: string;
  costPaise: null;
  isReturnable: false;
}

/** Resolve 'tinting' system key to the seeded variant UUID; pass normal variant IDs through. */
export function resolveLineItemId(handle: Handle, ctx: ICtx, itemId: string): string {
  const isSystemTintingRef = itemId === TINTING_SYSTEM_KEY;
  if (!isSystemTintingRef) {
    return itemId;
  }
  const variantId = findVariantIdBySystemKey(handle, ctx, TINTING_SYSTEM_KEY);
  const isMissingSystemItem = variantId === null;
  if (isMissingSystemItem) {
    throw new CoreError("NOT_FOUND", "Tinting charge item is not configured");
  }
  return variantId;
}

/** Validate and snapshot a machine-tinted bill line (spec 020 research D1, D2, D4, D6). */
export function prepareMachineTintLine(
  handle: Handle,
  ctx: ICtx,
  line: Pick<BillLineInput, "tint" | "machineTint" | "ratePaise">,
  systemKey: string | null,
): IMachineTintColumns | null {
  assertExclusiveTintChoice(line);
  assertMachineTintForVariant({ systemKey, machineTint: line.machineTint });
  const { machineTint } = line;
  const hasMachineTint = machineTint !== undefined;
  if (!hasMachineTint) {
    return null;
  }
  validateMachineAmount(line.ratePaise);
  const shade = new MachineTintRepository(handle, ctx).getShadeWithBrand(machineTint.shadeId);
  const isMissingShade = shade === null;
  if (isMissingShade) {
    throw new CoreError("NOT_FOUND", "This shade is not here any more");
  }
  return {
    tintShadeId: shade.id,
    tintShadeBrand: shade.brandName ?? "Custom",
    tintShadeCode: shade.shadeCode,
    tintShadeName: shade.shadeName,
    costPaise: null,
    isReturnable: false,
  };
}
