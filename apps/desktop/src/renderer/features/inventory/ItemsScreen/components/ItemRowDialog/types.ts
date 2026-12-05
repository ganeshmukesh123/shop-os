import type { Item } from "@shopos/core";

export interface IItemRowDialog {
  kind: "units" | "merge" | "names" | "history";
  item: Item;
}

export interface IItemRowDialogProps {
  dialog: IItemRowDialog;
  onClose: () => void;
  onMerged: (survivor: Item) => void;
}
