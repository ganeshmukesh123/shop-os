import type { IItem } from "@shopos/core";

export interface IMergeDialogProps {
  /** The duplicate: it is merged away into the item the owner keeps */
  item: IItem;
  onClose: () => void;
  onMerged: (survivor: IItem) => void;
}
