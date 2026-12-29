import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

export interface IMachineAmountCheck {
  amountPaise: Paise;
  /** True only for a tinted can priced below the plain can; never blocks saving (research D6). */
  isBelowPlainPrice: boolean;
}

/** Machine-quoted tinting amount must be a positive integer number of paise (> ₹0). */
export function validateMachineAmount(amountPaise: number): Paise {
  const isValidPositivePaise = Number.isSafeInteger(amountPaise) && amountPaise > 0;
  if (!isValidPositivePaise) {
    throw new CoreError("INVALID_MACHINE_AMOUNT", "Machine amount must be greater than ₹0");
  }
  return amountPaise;
}

/**
 * Validate a machine-quoted amount and check whether a tinted can is priced below the plain can.
 * Pass plainCanPricePaise = null for tint-only lines (no plain can to compare against).
 */
export function checkMachineAmount(input: {
  amountPaise: number;
  plainCanPricePaise: Paise | null;
}): IMachineAmountCheck {
  const validAmountPaise = validateMachineAmount(input.amountPaise);
  const { plainCanPricePaise } = input;
  const hasPlainCanPrice = plainCanPricePaise !== null;
  if (!hasPlainCanPrice) {
    return { amountPaise: validAmountPaise, isBelowPlainPrice: false };
  }
  const validPlainPrice = assertPaise(plainCanPricePaise, "plain can price");
  return {
    amountPaise: validAmountPaise,
    isBelowPlainPrice: validAmountPaise < validPlainPrice,
  };
}
