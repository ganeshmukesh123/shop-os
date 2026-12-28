import type { IItemHistoryEvent } from "@shopos/core";

export interface IHistoryTableProps {
  events: readonly IItemHistoryEvent[];
  /** The item shown: rows of other variants came from items merged into it */
  variantId: string;
  /** The shop's time zone, for the day of each change */
  timeZone: string;
}
