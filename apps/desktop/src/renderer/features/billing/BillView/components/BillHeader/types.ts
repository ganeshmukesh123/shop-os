import type { IBill, IItem } from "@shopos/core";

export interface IBillHeaderProps {
  bill: IBill;
  /** Items this bill took below zero, named in a warning. */
  negativeStockItems: IItem[];
  /** True when opened from the Bills screen ("Bill" heading), false right after saving. */
  isOpenedFromList: boolean;
}
