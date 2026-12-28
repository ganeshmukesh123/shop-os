import type { ReactElement } from "react";
import { useToast } from "../../../../../../../shared/components/Toast";
import { ImportPreview } from "../../../../../../import/ImportPreview";
import { DataIssuesDialog } from "../../../../../../items/DataIssues";
import { MergeLogDialog } from "../../../../../../items/MergeLog";
import { NewFamilyDialog } from "../../../../../../items/NewFamilyDialog";
import { LabelPrint } from "../../../../../../labels/LabelPrint";
import type { ItemsTool } from "../../types";
import { buildToolCallbacks } from "./buildToolCallbacks";
import type { IItemsToolDialogProps } from "./types";

/** The dialog of the tool chosen under More; what happens when it finishes is in buildToolCallbacks. */
export function ItemsToolDialog({ tool, actions, onClose }: IItemsToolDialogProps) {
  const callbacks = buildToolCallbacks({ actions, onClose, showToast: useToast() });
  const DIALOG_BY_TOOL: Record<ItemsTool, () => ReactElement> = {
    newFamily: () => (
      <NewFamilyDialog
        onClose={onClose}
        onSaved={callbacks.onFamilySaved}
        onOpenExisting={callbacks.onOpenExisting}
      />
    ),
    import: () => <ImportPreview onClose={onClose} onDone={callbacks.onImportDone} />,
    labels: () => <LabelPrint onClose={onClose} onDone={callbacks.onLabelsDone} />,
    dataIssues: () => <DataIssuesDialog onClose={onClose} />,
    mergeLog: () => <MergeLogDialog onClose={onClose} onReversed={actions.onReversed} />,
  };
  return DIALOG_BY_TOOL[tool]();
}
