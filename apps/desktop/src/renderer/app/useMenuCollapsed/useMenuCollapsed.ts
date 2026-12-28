import { useEffect, useState } from "react";
import { isToggleMenuShortcut, readIsMenuCollapsed, saveIsMenuCollapsed } from "./menuStorage";
import type { IMenuCollapsedState } from "./types";

/**
 * Whether the side menu is folded to its symbols (spec 019): read once at start, saved on each
 * change, toggled by the menu's button or Ctrl or Cmd + B.
 */
export function useMenuCollapsed(): IMenuCollapsedState {
  const [isMenuCollapsed, setIsMenuCollapsed] = useState(readIsMenuCollapsed);
  const toggleMenu = () => setIsMenuCollapsed((wasCollapsed) => !wasCollapsed);

  useEffect(() => {
    saveIsMenuCollapsed(isMenuCollapsed);
  }, [isMenuCollapsed]);

  useEffect(() => {
    const handleKeyDown = (keyboardEvent: KeyboardEvent) => {
      const isShortcut = isToggleMenuShortcut(keyboardEvent);
      if (isShortcut) {
        keyboardEvent.preventDefault();
        setIsMenuCollapsed((wasCollapsed) => !wasCollapsed);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return { isMenuCollapsed, toggleMenu };
}
