import type { IItem } from "@shopos/core";

export interface IItemRowActionsProps {
  item: IItem;
  onEdit: () => void;
  onAdjust: () => void;
  onUnits: () => void;
  onMerge: () => void;
  onNames: () => void;
  onHistory: () => void;
  onAddVariants: () => void;
  onToggleActive: () => void;
}

/** One entry of the row's ⋯ menu: its label and what choosing it does. */
export interface IRowMenuEntry {
  label: string;
  onSelect: () => void;
}
