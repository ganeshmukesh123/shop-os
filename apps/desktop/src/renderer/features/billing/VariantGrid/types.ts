import type { IItem } from "@shopos/core";

export interface IVariantGridProps {
  familyId: string;
  /** The family's name, for the dialog title */
  title: string;
  onPick: (item: IItem) => void;
  onClose: () => void;
}
