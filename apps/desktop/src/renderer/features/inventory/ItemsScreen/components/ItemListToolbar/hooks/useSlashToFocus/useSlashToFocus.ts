import { useEffect, type RefObject } from "react";

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** Is the keyboard already typing into a field? Then "/" is text, not a shortcut. */
function isTypingInField(target: EventTarget | null): boolean {
  const element = target instanceof HTMLElement ? target : null;
  return Boolean(element && (TYPING_TAGS.has(element.tagName) || element.isContentEditable));
}

/** "/" moves the focus to this field when no field has it (spec 021 FR-007, design 5.3). */
export function useSlashToFocus(fieldRef: RefObject<HTMLInputElement | null>): void {
  useEffect(() => {
    const focusOnSlash = (keyboardEvent: KeyboardEvent) => {
      const hasModifier = keyboardEvent.ctrlKey || keyboardEvent.metaKey || keyboardEvent.altKey;
      const isShortcut =
        keyboardEvent.key === "/" && !hasModifier && !isTypingInField(keyboardEvent.target);
      if (isShortcut) {
        keyboardEvent.preventDefault();
        fieldRef.current?.focus();
      }
    };
    window.addEventListener("keydown", focusOnSlash);
    return () => window.removeEventListener("keydown", focusOnSlash);
  }, [fieldRef]);
}
