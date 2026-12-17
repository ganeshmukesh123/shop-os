import type { IItem } from "@shopos/core";

/** What each of an item's actions does; the screen that owns the dialogs builds them. */
export interface IItemActionHandlers {
  onEdit: () => void;
  onAdjust: () => void;
  onUnits: () => void;
  onMerge: () => void;
  onNames: () => void;
  onHistory: () => void;
  onAddVariants: () => void;
  onToggleActive: () => void;
}

export interface IItemActionsMenuProps extends Omit<IItemActionHandlers, "onAdjust"> {
  item: IItem;
  /** Set both to open the menu from outside, as the grid does on the context-menu key */
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

/** One entry of the ⋯ menu: its label and what choosing it does. */
export interface IItemMenuEntry {
  label: string;
  onSelect: () => void;
}
