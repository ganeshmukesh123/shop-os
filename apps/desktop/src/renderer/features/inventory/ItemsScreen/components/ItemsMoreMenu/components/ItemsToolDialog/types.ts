import type { IFamily, ILikelyDuplicate } from "@shopos/core";
import type { useToast } from "../../../../../../../shared/components/Toast";
import type { IItemsToolActions, ItemsTool } from "../../types";

export interface IItemsToolDialogProps {
  tool: ItemsTool;
  actions: IItemsToolActions;
  onClose: () => void;
}

export interface IToolCallbackOptions {
  actions: IItemsToolActions;
  onClose: () => void;
  /** The screen's toast; a finished tool shows its summary as a success */
  showToast: ReturnType<typeof useToast>;
}

/** What each tool's dialog calls when it finishes; every one closes the dialog first. */
export interface IToolCallbacks {
  onFamilySaved: (family: IFamily) => void;
  onOpenExisting: (duplicate: ILikelyDuplicate) => void;
  onImportDone: (summary: string) => void;
  onLabelsDone: (summary: string) => void;
}
