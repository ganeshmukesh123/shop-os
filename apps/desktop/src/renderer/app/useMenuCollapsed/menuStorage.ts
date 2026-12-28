import {
  COLLAPSED_VALUE,
  EXPANDED_VALUE,
  SIDE_MENU_STORAGE_KEY,
  TOGGLE_MENU_KEY,
} from "./constants";

/** The saved state; anything but "collapsed", or a storage that cannot be read, means expanded. */
export function readIsMenuCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDE_MENU_STORAGE_KEY) === COLLAPSED_VALUE;
  } catch {
    return false;
  }
}

/** Saves the state; a failed write is ignored, the menu still toggles for this session. */
export function saveIsMenuCollapsed(isMenuCollapsed: boolean): void {
  try {
    window.localStorage.setItem(
      SIDE_MENU_STORAGE_KEY,
      isMenuCollapsed ? COLLAPSED_VALUE : EXPANDED_VALUE,
    );
  } catch {
    // Storage full or disabled: nothing to do.
  }
}

export function isToggleMenuShortcut(keyboardEvent: KeyboardEvent): boolean {
  const hasCommandKey = keyboardEvent.ctrlKey || keyboardEvent.metaKey;
  return hasCommandKey && keyboardEvent.key.toLowerCase() === TOGGLE_MENU_KEY;
}
