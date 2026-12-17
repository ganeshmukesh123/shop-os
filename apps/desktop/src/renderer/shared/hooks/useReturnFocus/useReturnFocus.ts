import { useLayoutEffect, useRef } from "react";

const TRANSIENT_LAYERS = "[role=dialog], [role=alertdialog], [role=menu]";
let lastOutsideFocus: HTMLElement | null = null;
let pendingOpener: HTMLElement | null = null;

const isOutsideLayer = (element: Element): boolean => element.closest(TRANSIENT_LAYERS) === null;

document.addEventListener("focusin", (focusEvent) => {
  const target = focusEvent.target;
  const isPageElement = target instanceof HTMLElement && isOutsideLayer(target);
  if (isPageElement) {
    lastOutsideFocus = target;
  }
});

/** Records the return target when a dialog is opened from a closing menu item (spec 021 FR-012). */
export function rememberReturnFocus(target: HTMLElement | null): void {
  pendingOpener = target;
  setTimeout(() => {
    if (pendingOpener === target) {
      pendingOpener = null;
    }
  }, 0);
}

function resolveOpener(): HTMLElement | null {
  if (pendingOpener !== null) {
    const recorded = pendingOpener;
    pendingOpener = null;
    return recorded;
  }
  const active = document.activeElement;
  const isOutsideActive =
    active instanceof HTMLElement && active !== document.body && isOutsideLayer(active);
  return isOutsideActive ? active : lastOutsideFocus;
}

/** Remembers what opened a Radix dialog without a Trigger and restores focus on close (FR-012). */
export function useReturnFocus() {
  const openerRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    openerRef.current = resolveOpener();
  }, []);
  return (closeEvent: Event) => {
    const opener = openerRef.current;
    const canReturn = opener !== null && opener.isConnected;
    if (canReturn) {
      closeEvent.preventDefault();
      opener.focus();
    }
  };
}
