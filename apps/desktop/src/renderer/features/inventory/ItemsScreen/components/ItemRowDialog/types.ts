import type { IItem, IVariant } from "@shopos/core";

export interface IItemRowDialog {
  kind: "units" | "merge" | "names" | "history" | "addVariants";
  item: IItem;
}

export interface IItemRowDialogProps {
  dialog: IItemRowDialog;
  onClose: () => void;
  onMerged: (survivor: IItem) => void;
  /** Spec 002 T100: new variants were added to the item's family from this dialog */
  onVariantsAdded: (variants: IVariant[], savedFrom: IItemRowDialog) => void;
}
