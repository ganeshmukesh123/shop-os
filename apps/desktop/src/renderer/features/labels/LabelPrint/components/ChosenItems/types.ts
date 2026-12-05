import type { Item } from "@shopos/core";

export interface IChosenItemsProps {
  items: readonly Item[];
  onRemove: (itemId: string) => void;
}
