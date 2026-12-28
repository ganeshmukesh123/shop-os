import type { IItem } from "@shopos/core";

export interface IChosenItemsProps {
  items: readonly IItem[];
  onRemove: (itemId: string) => void;
}
