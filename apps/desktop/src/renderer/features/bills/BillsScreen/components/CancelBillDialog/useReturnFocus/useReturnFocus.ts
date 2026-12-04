import { useState, type RefObject } from "react";

/** Without a Radix trigger, restore the opener or use the surviving button after cancellation. */
export function useReturnFocus(
  fallbackFocusRef?: RefObject<HTMLButtonElement>,
): (closeFocusEvent: Event) => void {
  const [opener] = useState(() => document.activeElement);
  return (closeFocusEvent) => {
    const hasOpener = opener instanceof HTMLElement && opener.isConnected;
    const target = hasOpener ? opener : fallbackFocusRef?.current;
    if (target?.isConnected) {
      closeFocusEvent.preventDefault();
      target.focus();
    }
  };
}
