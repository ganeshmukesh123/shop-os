import type { IItem } from "@shopos/core";

export interface IItemFormProps {
  /** The item to edit; leave out to add a new one. */
  item?: IItem;
  onClose: () => void;
  onDone: () => void;
}
