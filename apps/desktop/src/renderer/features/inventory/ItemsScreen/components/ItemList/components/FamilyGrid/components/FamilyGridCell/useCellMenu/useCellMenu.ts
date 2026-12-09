import { useState, type MouseEvent } from "react";

/**
 * A grid cell's menu (spec 021, owner 2026-12-07): a right-click opens it in place of the
 * browser's own. The cell has no ⋯ button and no single-key shortcuts.
 */
export function useCellMenu() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const openMenuOnRightClick = (mouseEvent: MouseEvent) => {
    mouseEvent.preventDefault();
    setIsMenuOpen(true);
  };
  return { isMenuOpen, setIsMenuOpen, openMenuOnRightClick };
}
