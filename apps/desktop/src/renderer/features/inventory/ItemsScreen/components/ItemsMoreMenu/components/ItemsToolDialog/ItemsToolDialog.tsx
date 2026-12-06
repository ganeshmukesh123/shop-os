import type { ReactElement } from "react";
import { useToast } from "../../../../../../../shared/components/Toast";
import { ImportPreview } from "../../../../../../import/ImportPreview";
import { DataIssuesDialog } from "../../../../../../items/DataIssues";
import { MergeLogDialog } from "../../../../../../items/MergeLog";
import { NewFamilyDialog } from "../../../../../../items/NewFamilyDialog";
import { LabelPrint } from "../../../../../../labels/LabelPrint";
import type { ItemsTool } from "../../types";
import type { IItemsToolDialogProps } from "./types";

/** The dialog of the tool chosen under More; each closes itself before telling the screen. */
export function ItemsToolDialog({ tool, actions, onClose }: IItemsToolDialogProps) {
  const toast = useToast();
  const closeThenToast = (summary: string) => {
    onClose();
    toast("success", summary);
  };
  const DIALOG_BY_TOOL: Record<ItemsTool, () => ReactElement> = {
    newFamily: () => (
      <NewFamilyDialog
        onClose={onClose}
        onSaved={(family) => {
          onClose();
          actions.onFamilySaved(family);
        }}
        onOpenExisting={(duplicate) => {
          onClose();
          actions.onOpenExisting(duplicate);
        }}
      />
    ),
    import: () => (
      <ImportPreview
        onClose={onClose}
        onDone={(summary) => {
          closeThenToast(summary);
          actions.onImported();
        }}
      />
    ),
    labels: () => <LabelPrint onClose={onClose} onDone={closeThenToast} />,
    dataIssues: () => <DataIssuesDialog onClose={onClose} />,
    mergeLog: () => <MergeLogDialog onClose={onClose} onReversed={actions.onReversed} />,
  };
  return DIALOG_BY_TOOL[tool]();
}
