import { useEffect } from "react";
import { matchBillingShortcut, type BillingShortcutId } from "../../shortcuts";

interface ICounterShortcutActions {
  enabled: boolean;
  onShortcut: (shortcut: BillingShortcutId) => void;
}

/** Wires counter function-key and Ctrl shortcuts on the New bill screen (spec 003 T027). */
export function useCounterShortcuts({ enabled, onShortcut }: ICounterShortcutActions): void {
  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (keyboardEvent: KeyboardEvent) => {
      const matched = matchBillingShortcut(keyboardEvent);
      if (!matched) return;
      if (matched === "escape") {
        onShortcut(matched);
        return;
      }
      keyboardEvent.preventDefault();
      onShortcut(matched);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled, onShortcut]);
}
