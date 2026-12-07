import type { IBill } from "@shopos/core";

export interface IBillRowProps {
  bill: IBill;
  /** Called with the bill's id when its number is chosen. */
  onOpen: (billId: string) => void;
}
