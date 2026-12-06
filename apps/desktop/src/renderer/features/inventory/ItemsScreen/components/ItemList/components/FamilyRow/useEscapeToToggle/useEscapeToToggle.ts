import { useRef, type KeyboardEvent } from "react";

/** Esc anywhere in an open family's grid puts the focus back on its ▸ (spec 021 FR-012). */
export function useEscapeToToggle() {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const returnOnEscape = (keyboardEvent: KeyboardEvent<HTMLElement>) => {
    const isEscape = keyboardEvent.key === "Escape";
    if (isEscape) {
      keyboardEvent.stopPropagation();
      toggleRef.current?.focus();
    }
  };
  return { toggleRef, returnOnEscape };
}
