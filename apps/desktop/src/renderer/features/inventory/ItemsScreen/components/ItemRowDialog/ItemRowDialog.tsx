import type { IVariant } from "@shopos/core";
import { AddVariantsForm } from "../../../../items/AddVariantsForm";
import { ItemHistory } from "../../../../items/ItemHistory";
import { ItemNamesPanel } from "../../../../items/ItemNamesPanel";
import { MergeDialog } from "../../../../items/MergeDialog";
import { UnitsDialog } from "../../../../items/UnitsDialog";
import type { IItemRowDialogProps } from "./types";

/** The dialog an item row opened: its other units (spec 002 T037), names and codes (T049) or a merge (T051). */
export function ItemRowDialog({ dialog, onClose, onMerged, onVariantsAdded }: IItemRowDialogProps) {
  if (dialog.kind === "addVariants") {
    const familyId = dialog.item.familyId ?? "";
    const onSaved = (variants: IVariant[]) => onVariantsAdded(variants, dialog);
    return <AddVariantsForm familyId={familyId} onClose={onClose} onSaved={onSaved} />;
  }
  if (dialog.kind === "names") return <ItemNamesPanel item={dialog.item} onClose={onClose} />;
  if (dialog.kind === "history") return <ItemHistory item={dialog.item} onClose={onClose} />;
  return dialog.kind === "units" ? (
    <UnitsDialog item={dialog.item} onClose={onClose} />
  ) : (
    <MergeDialog item={dialog.item} onClose={onClose} onMerged={onMerged} />
  );
}
