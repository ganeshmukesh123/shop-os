import { useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { ADJUST_KEY, HISTORY_KEY, MENU_KEY } from "../../../constants";
import type { IItemActionHandlers } from "../../../../../../ItemActionsMenu";

function resolveCellAction(
  keyboardEvent: KeyboardEvent<HTMLButtonElement>,
  handlers: IItemActionHandlers,
  openMenu: () => void,
): (() => void) | undefined {
  const hasModifier = keyboardEvent.ctrlKey || keyboardEvent.metaKey || keyboardEvent.altKey;
  if (hasModifier) return undefined;
  if (keyboardEvent.key === "F10" && keyboardEvent.shiftKey) return openMenu;
  const actionByKey: Record<string, () => void> = {
    [ADJUST_KEY]: handlers.onAdjust,
    [HISTORY_KEY]: handlers.onHistory,
    [MENU_KEY.toLowerCase()]: openMenu,
  };
  return actionByKey[keyboardEvent.key.toLowerCase()];
}

/**
 * Cell keys (A, H, Menu, Shift+F10) and right-click menu props returning focus to the cell on
 * close (FR-011). With Ctrl, Cmd or Alt, cell keys do nothing.
 */
export function useCellKeys(handlers: IItemActionHandlers) {
  const cellRef = useRef<HTMLButtonElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const openMenu = () => setIsMenuOpen(true);
  const runKey = (keyboardEvent: KeyboardEvent<HTMLButtonElement>) => {
    const action = resolveCellAction(keyboardEvent, handlers, openMenu);
    if (action !== undefined) {
      keyboardEvent.preventDefault();
      action();
    }
  };
  const openMenuOnRightClick = (mouseEvent: MouseEvent) => {
    mouseEvent.preventDefault();
    openMenu();
  };
  const returnFocusToCell = (closeEvent: Event) => {
    const canFocusCell =
      cellRef.current !== null && document.querySelector("[role=dialog]") === null;
    if (canFocusCell) {
      closeEvent.preventDefault();
      cellRef.current?.focus();
    }
  };
  return {
    cellRef,
    runKey,
    openMenuOnRightClick,
    menuProps: {
      isOpen: isMenuOpen,
      onOpenChange: setIsMenuOpen,
      onCloseAutoFocus: returnFocusToCell,
      returnFocusRef: cellRef,
      onMenuAdjust: handlers.onAdjust,
    },
  };
}
