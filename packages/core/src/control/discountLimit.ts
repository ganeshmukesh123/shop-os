export interface IDiscountLimit {
  bp: number | null;
  paise: number | null;
}
export function discountLimit(role: IDiscountLimit, user: IDiscountLimit): IDiscountLimit {
  return { bp: user.bp ?? role.bp, paise: user.paise ?? role.paise };
}
