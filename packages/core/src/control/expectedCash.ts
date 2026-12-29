import { CoreError } from "../errors";

function checkedPaise(value: number): number {
  if (!Number.isSafeInteger(value))
    throw new CoreError("INVALID_AMOUNT", "Expected whole paise within the safe integer range.");
  return value;
}
export function expectedCash(entries: readonly { amountPaise: number }[]): number {
  return entries.reduce((total, entry) => checkedPaise(total + checkedPaise(entry.amountPaise)), 0);
}
export function cashVariance(expectedPaise: number, countedPaise: number): number {
  if (countedPaise < 0) throw new CoreError("INVALID_AMOUNT", "Cash counted cannot be negative.");
  return checkedPaise(checkedPaise(countedPaise) - checkedPaise(expectedPaise));
}
