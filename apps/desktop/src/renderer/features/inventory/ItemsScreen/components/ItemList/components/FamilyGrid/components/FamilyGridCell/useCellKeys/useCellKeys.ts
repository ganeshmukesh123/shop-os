import { useRef, useState, type KeyboardEvent } from "react";
import { ADJUST_KEY, HISTORY_KEY, MENU_KEY } from "../../../constants";
import type { IItemActionHandlers } from "../../../../../../ItemActionsMenu";

/**
 * A grid cell's keys (contracts/items-screen.md): A adjusts stock, H shows history, the menu key
 * opens the ⋯ menu. Closing ⋯ without opening a dialog puts focus back on the cell so arrow keys,
 * A and H keep working. With Ctrl, Cmd or Alt they do nothing.
 */
export function useCellKeys(handlers: IItemActionHandlers) {
  const cellRef = useRef<HTMLButtonElement>(null);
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
  const returnFocusToCell = (closeEvent: Event) => {
    const canFocusCell =
      cellRef.current !== null && document.querySelector("[role=dialog]") === null;
    if (canFocusCell) {
      closeEvent.preventDefault();
      cellRef.current?.focus();
    }
  };
  return { cellRef, isMenuOpen, setIsMenuOpen, runKey, returnFocusToCell };
}
