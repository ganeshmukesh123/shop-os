import { useState } from "react";

/**
 * Closing with unsaved changes asks first (spec 021 FR-020): Esc and Close go through
 * requestClose, which ignores close while busy and closes at once only when nothing was typed.
 */
export function useDiscardGuard(isDirty: boolean, isBusy: boolean, onClose: () => void) {
  const [isAsking, setIsAsking] = useState(false);
  const requestClose = () => {
    if (isBusy) return;
    if (isDirty) {
      setIsAsking(true);
      return;
    }
    onClose();
  };
  return { isAsking, requestClose, keepEditing: () => setIsAsking(false) };
}
