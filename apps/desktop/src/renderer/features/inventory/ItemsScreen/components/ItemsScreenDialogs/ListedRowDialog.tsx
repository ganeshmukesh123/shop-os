import { useToast } from "../../../../../shared/components/Toast";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { ItemRowDialog } from "../ItemRowDialog";
import type { IListedRowDialogProps } from "./types";

/** A row's units, merge, names, history or add-variants dialog; a save says so and reloads. */
export function ListedRowDialog({ rowDialog, dialogs, onChanged }: IListedRowDialogProps) {
  const toast = useToast();
  const reloadSaying = (savedText: string) => {
    toast("success", savedText);
    onChanged();
  };
  return (
    <ItemRowDialog
      dialog={rowDialog}
      onClose={() => dialogs.closeRowDialog()}
      onMerged={(survivor) => {
        dialogs.closeRowDialog();
        reloadSaying(fillText(uiText.merge.merged, { survivor: survivor.name }));
      }}
      onVariantsAdded={(variants, savedFrom) => {
        dialogs.closeRowDialog(savedFrom);
        reloadSaying(fillText(uiText.family.addVariants.saved, { count: variants.length }));
      }}
    />
  );
}
