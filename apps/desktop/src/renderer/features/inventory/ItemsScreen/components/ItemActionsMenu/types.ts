import type { RefObject } from "react";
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
  /** Adds Adjust stock to the menu, for a grid cell that has no Adjust stock button (FR-011) */
  onMenuAdjust?: () => void;
  /** Set both to open the menu from outside, as the grid does on the context-menu key */
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /** No ⋯ button: the menu opens only from outside (a grid cell's menu key, Shift+F10 or right-click) */
  isTriggerHidden?: boolean;
  /** Overrides where focus goes when the menu closes (a grid cell focuses itself, not ⋯) */
  onCloseAutoFocus?: (closeEvent: Event) => void;
  /** Element to return focus to after a dialog opened from this menu closes; defaults to ⋯ */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

/** One entry of the ⋯ menu: its label and what choosing it does. */
export interface IItemMenuEntry {
  label: string;
  onSelect: () => void;
}
