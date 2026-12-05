import type { Item, IVariant } from "@shopos/core";

export interface IItemRowDialog {
  kind: "units" | "merge" | "names" | "history" | "addVariants";
  item: Item;
}

export interface IItemRowDialogProps {
  dialog: IItemRowDialog;
  onClose: () => void;
  onMerged: (survivor: Item) => void;
  /** Spec 002 T100: new variants were added to the item's family from this dialog */
  onVariantsAdded: (variants: IVariant[], savedFrom: IItemRowDialog) => void;
}
