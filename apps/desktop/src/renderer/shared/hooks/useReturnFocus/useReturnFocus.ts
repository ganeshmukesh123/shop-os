import { useState } from "react";

/**
 * For a Radix dialog opened by a key rather than a Dialog.Trigger (A on a grid cell): Radix then
 * has no trigger to focus on close and the focus falls to the page. This remembers what had the
 * focus when the dialog opened and gives it back (spec 021 FR-012). Pass it as onCloseAutoFocus.
 */
export function useReturnFocus() {
  const [opener] = useState(() => document.activeElement);
  return (closeEvent: Event) => {
    const canReturn = opener instanceof HTMLElement && opener.isConnected;
    if (canReturn) {
      closeEvent.preventDefault();
      opener.focus();
    }
  };
}
