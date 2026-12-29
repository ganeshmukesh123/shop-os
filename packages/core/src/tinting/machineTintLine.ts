import type { FamilyKind } from "../catalogue/variantDraft";
import { CoreError } from "../errors";
import { mulQtyRate, type Paise } from "../money";
import { validateMachineAmount } from "./machineAmount";

/** System key identifying the hidden seeded Tinting charge item (spec 020 research D4, D5). */
export const TINTING_SYSTEM_KEY = "tinting" as const;

/** Reserved item_code for the seeded Tinting variant (OI-5: cannot collide with ITM-0001). */
export const TINTING_ITEM_CODE = "SYS-TINTING" as const;

/**
 * Single source of truth for whether a variant skips stock movements (spec 020 research D4).
 * Any variant marked with a system_key (e.g. tinting, future delivery charge) never tracks stock.
 */
export function isStocklessVariant(variant: { systemKey?: string | null }): boolean {
  return variant.systemKey !== null && variant.systemKey !== undefined;
}

/** Formula tint (`tint`) and machine tint (`machineTint`) cannot both be set on the same line. */
export function assertExclusiveTintChoice(line: { tint?: unknown; machineTint?: unknown }): void {
  const hasBothTintModes = line.tint !== undefined && line.machineTint !== undefined;
  if (hasBothTintModes) {
    throw new CoreError(
      "INVALID_FIELD",
      "A bill line cannot have both formula tint and machine tint",
    );
  }
}

/** Machine tinting is required on the Tinting charge item and allowed only on base paint cans or Tinting. */
export function assertMachineTintForVariant(input: {
  systemKey?: string | null;
  familyKind?: FamilyKind | null;
  machineTint?: unknown;
}): void {
  const isTintingSystemVariant = input.systemKey === TINTING_SYSTEM_KEY;
  const isMissingRequiredTint = isTintingSystemVariant && input.machineTint === undefined;
  if (isMissingRequiredTint) {
    throw new CoreError("MACHINE_TINT_REQUIRED", "A tinting charge line requires a shade");
  }
  const hasMachineTint = input.machineTint !== undefined;
  const isAllowedTarget = isTintingSystemVariant || input.familyKind === "base_paint";
  const isDisallowedTarget = hasMachineTint && isAllowedTarget === false;
  if (isDisallowedTarget) {
    throw new CoreError("NOT_A_BASE", "This item is not a base paint, so it cannot be tinted");
  }
}

/** FR-008: machine-tint sales require a branded library shade; custom formulas stay on the formula path. */
export function assertBrandedLibraryShade(shade: {
  source: string;
  brandId: string | null;
  brandName: string | null;
}): string {
  const isLibraryShade = shade.source === "library";
  const trimmedBrand = shade.brandName?.trim() ?? "";
  const hasBrand = shade.brandId !== null && trimmedBrand.length > 0;
  const isCustomOrUnbranded = isLibraryShade === false || hasBrand === false;
  if (isCustomOrUnbranded) {
    throw new CoreError("INVALID_FIELD", "Machine tinting requires a branded library shade");
  }
  return trimmedBrand;
}

/** Total paise for a machine-tinted line: quantity (thousandths) x machine amount per can. */
export function computeMachineTintLineTotal(input: {
  quantityMilli: number;
  amountPerCanPaise: Paise;
}): Paise {
  const isValidQuantity = Number.isSafeInteger(input.quantityMilli) && input.quantityMilli > 0;
  if (!isValidQuantity) {
    throw new CoreError("INVALID_QUANTITY", "quantity must be greater than zero");
  }
  const validAmountPaise = validateMachineAmount(input.amountPerCanPaise);
  return mulQtyRate(input.quantityMilli, validAmountPaise);
}
