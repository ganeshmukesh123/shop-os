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

/** A system-key charge item (such as Tinting) requires `machineTint` on every bill line. */
export function assertMachineTintForVariant(input: {
  systemKey?: string | null;
  machineTint?: unknown;
}): void {
  const isMissingRequiredTint = isStocklessVariant(input) && input.machineTint === undefined;
  if (isMissingRequiredTint) {
    throw new CoreError("MACHINE_TINT_REQUIRED", "A tinting charge line requires a shade");
  }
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
