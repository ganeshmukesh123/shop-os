import { useEffect, type RefObject } from "react";

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
/** Inside these, "/" belongs to what is open (type-to-find in a menu or list, a dialog's fields) */
const OPEN_LAYER_SELECTOR = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

/** Is the keyboard already typing into a field? Then "/" is text, not a shortcut. */
function isTypingInField(element: HTMLElement | null): boolean {
  return Boolean(element && (TYPING_TAGS.has(element.tagName) || element.isContentEditable));
}

/** Is "/" meant for something else: a field, an open dialog or menu, or an earlier handler? */
function isTakenElsewhere(keyboardEvent: KeyboardEvent): boolean {
  const element = keyboardEvent.target instanceof HTMLElement ? keyboardEvent.target : null;
  const isInOpenLayer = Boolean(element?.closest(OPEN_LAYER_SELECTOR));
  const hasModifier = keyboardEvent.ctrlKey || keyboardEvent.metaKey || keyboardEvent.altKey;
  return keyboardEvent.defaultPrevented || hasModifier || isInOpenLayer || isTypingInField(element);
}

/** "/" moves the focus to this field when no field has it (spec 021 FR-007, design 5.3). */
export function useSlashToFocus(fieldRef: RefObject<HTMLInputElement | null>): void {
  useEffect(() => {
    const focusOnSlash = (keyboardEvent: KeyboardEvent) => {
      const isSlash = keyboardEvent.key === "/";
      const isShortcut = isSlash && isTakenElsewhere(keyboardEvent) === false;
      if (isShortcut) {
        keyboardEvent.preventDefault();
        fieldRef.current?.focus();
      }
    };
    window.addEventListener("keydown", focusOnSlash);
    return () => window.removeEventListener("keydown", focusOnSlash);
  }, [fieldRef]);
}
