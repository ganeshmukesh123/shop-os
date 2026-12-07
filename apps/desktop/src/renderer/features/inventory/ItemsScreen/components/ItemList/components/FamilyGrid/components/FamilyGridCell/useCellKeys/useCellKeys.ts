import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { ADJUST_KEY, HISTORY_KEY, MENU_KEY } from "../../../constants";
import type { IItemActionHandlers } from "../../../../../../ItemActionsMenu";

/**
 * A grid cell's keys (contracts/items-screen.md): A adjusts stock, H shows history, the menu key
 * or a right-click opens the item's menu. Enter is the button's own click (edit). With Ctrl, Cmd or Alt they do nothing.
 */
export function useCellKeys(handlers: IItemActionHandlers) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const actionByKey: Record<string, () => void> = {
    [ADJUST_KEY]: handlers.onAdjust,
    [HISTORY_KEY]: handlers.onHistory,
    [MENU_KEY.toLowerCase()]: () => setIsMenuOpen(true),
  };
  const runKey = (keyboardEvent: KeyboardEvent<HTMLButtonElement>) => {
    const action = actionByKey[keyboardEvent.key.toLowerCase()];
    const hasModifier = keyboardEvent.ctrlKey || keyboardEvent.metaKey || keyboardEvent.altKey;
    const isCellKey = action !== undefined && hasModifier === false;
    if (isCellKey) {
      keyboardEvent.preventDefault();
      action();
    }
  };
  /** A right-click opens the item's menu in place of the browser's own */
  const openMenuOnRightClick = (mouseEvent: MouseEvent) => {
    mouseEvent.preventDefault();
    setIsMenuOpen(true);
  };
  return { isMenuOpen, setIsMenuOpen, runKey, openMenuOnRightClick };
}
