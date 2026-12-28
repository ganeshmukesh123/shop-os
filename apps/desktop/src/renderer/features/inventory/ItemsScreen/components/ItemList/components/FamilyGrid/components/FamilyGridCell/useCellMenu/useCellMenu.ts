import { useRef, useState, type MouseEvent } from "react";

/**
 * A grid cell's right-click menu (spec 021, owner 2026-12-07): no ⋯ button and no single-key
 * shortcuts, while restoring focus to the cell on menu or dialog close (FR-012).
 */
export function useCellMenu(onAdjust: () => void) {
  const cellRef = useRef<HTMLButtonElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const openMenuOnRightClick = (mouseEvent: MouseEvent) => {
    mouseEvent.preventDefault();
    setIsMenuOpen(true);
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
    openMenuOnRightClick,
    menuProps: {
      isOpen: isMenuOpen,
      onOpenChange: setIsMenuOpen,
      onCloseAutoFocus: returnFocusToCell,
      returnFocusRef: cellRef,
      onMenuAdjust: onAdjust,
    },
  };
}
