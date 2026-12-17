import { useRef, type KeyboardEvent } from "react";

/**
 * Esc inside an open family's grid puts the focus back on its ▸ (spec 021 FR-012), leaving alone
 * an Esc that closed a portaled menu or dialog or was already handled.
 */
export function useEscapeToToggle() {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const returnOnEscape = (keyboardEvent: KeyboardEvent<HTMLElement>) => {
    const isOwnEscape =
      keyboardEvent.key === "Escape" &&
      keyboardEvent.defaultPrevented === false &&
      keyboardEvent.currentTarget.contains(keyboardEvent.target as Node);
    if (isOwnEscape) {
      toggleRef.current?.focus();
    }
  };
  return { toggleRef, returnOnEscape };
}
