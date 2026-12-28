import type { IItem } from "@shopos/core";

export interface IItemHistoryProps {
  item: IItem;
  onClose: () => void;
}
