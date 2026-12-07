import type { IBill, IBillLine, IItem } from "@shopos/core";

export interface IBillViewProps {
  bill: IBill;
  lines: IBillLine[];
  negativeStockItems: IItem[];
  /** Right after saving: the last button starts a new bill. */
  onNew?: () => void;
  /** Opened from the Bills screen: the last button goes back to the list. */
  onBack?: () => void;
  /** Offered as "Cancel bill" while the bill is posted; the Bills screen asks for the reason. */
  onCancel?: () => void;
}
