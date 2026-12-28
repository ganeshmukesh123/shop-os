import type { IToolCallbackOptions, IToolCallbacks } from "./types";

/**
 * What the Items screen does after a tool under More finishes. Each closes the dialog first,
 * so the toast or the reloaded list is not hidden behind it.
 */
export function buildToolCallbacks({
  actions,
  onClose,
  showToast,
}: IToolCallbackOptions): IToolCallbacks {
  const closeThenShow = (summary: string) => {
    onClose();
    showToast("success", summary);
  };
  return {
    onFamilySaved: (family) => {
      onClose();
      actions.onFamilySaved(family);
    },
    onOpenExisting: (duplicate) => {
      onClose();
      actions.onOpenExisting(duplicate);
    },
    onImportDone: (summary) => {
      closeThenShow(summary);
      actions.onImported();
    },
    onLabelsDone: closeThenShow,
  };
}
