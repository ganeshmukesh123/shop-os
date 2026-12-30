import { CoreError } from "../errors";
import { percentOfPaise, assertPaise } from "../money";
export interface IDiscountLimit {
  bp: number | null;
  paise: number | null;
}
export function discountLimit(role: IDiscountLimit, user: IDiscountLimit): IDiscountLimit {
  validateLimit(role);
  validateLimit(user);
  return { bp: user.bp ?? role.bp, paise: user.paise ?? role.paise };
}
function validateLimit({ bp, paise }: IDiscountLimit) {
  if (bp !== null && (!Number.isSafeInteger(bp) || bp < 0 || bp > 10000))
    throw new CoreError("INVALID_DISCOUNT", "Invalid basis points.");
  if (paise !== null && (!Number.isSafeInteger(paise) || paise < 0))
    throw new CoreError("INVALID_DISCOUNT", "Invalid paise limit.");
}

export function effectiveDiscountLimit(
  role: IDiscountLimit,
  user: IDiscountLimit,
  billTotalPaise: number,
) {
  if (assertPaise(billTotalPaise) < 0)
    throw new CoreError("INVALID_AMOUNT", "Negative bill total.");
  const { bp, paise } = discountLimit(role, user);
  if (bp === null) return paise;
  const percent = percentOfPaise(billTotalPaise, bp);
  return paise === null ? percent : Math.min(percent, paise);
}
